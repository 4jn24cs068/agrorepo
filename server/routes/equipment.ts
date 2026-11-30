import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

// List equipment marketplace products with optional category/search filters
router.get('/equipment', (req, res) => {
  const db = getDb();
  const { category = '', search = '', sponsoredOnly = '' } = req.query as Record<string, string>;

  const conditions: string[] = [];
  const params: any[] = [];

  if (category && category !== 'All') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (search) {
    conditions.push('(name LIKE ? OR brand LIKE ? OR description LIKE ?)');
    const like = `%${search.trim()}%`;
    params.push(like, like, like);
  }
  if (sponsoredOnly === 'true') {
    conditions.push('is_sponsored = 1');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const items = db.prepare(`SELECT * FROM equipment_products ${where} ORDER BY is_sponsored DESC, id ASC`).all(...params);
  res.json({ equipment: items });
});

// Checkout equipment order (supports Farmer reward point redemption + simulated payment)
router.post('/equipment/orders', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { items, pointsToRedeem = 0, paymentMethod = 'Simulated UPI / COD', deliveryAddress } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }
  if (!deliveryAddress || String(deliveryAddress).trim().length < 5) {
    res.status(400).json({ error: 'Please provide a valid delivery address.' });
    return;
  }

  try {
    const orderResult = db.transaction(() => {
      let totalMrp = 0;
      let totalAfterOffer = 0;
      let maxPointsAllowed = 0;
      const lineItems: Array<{
        id: number;
        name: string;
        qty: number;
        unitPrice: number;
        discountedUnit: number;
        description: string;
        image_url: string;
        category: string;
        brand: string;
      }> = [];

      for (const reqItem of items) {
        const prod = db.prepare('SELECT * FROM equipment_products WHERE id = ?').get(Number(reqItem.equipmentId)) as any;
        const qty = Math.max(1, Math.floor(Number(reqItem.quantity || 1)));
        if (!prod) throw { status: 404, message: `Equipment product #${reqItem.equipmentId} not found.` };
        if (prod.stock < qty) throw { status: 400, message: `Insufficient stock for ${prod.name}.` };

        const discountedUnit = Number((prod.price * (1 - prod.discount_percent / 100)).toFixed(2));
        totalMrp += prod.price * qty;
        totalAfterOffer += discountedUnit * qty;
        maxPointsAllowed += prod.max_points_redeemable * qty;

        db.prepare('UPDATE equipment_products SET stock = stock - ? WHERE id = ?').run(qty, prod.id);
        lineItems.push({
          id: prod.id,
          name: prod.name,
          qty,
          unitPrice: prod.price,
          discountedUnit,
          description: prod.description,
          image_url: prod.image_url,
          category: prod.category,
          brand: prod.brand,
        });
      }

      let pointsUsed = Math.max(0, Math.floor(Number(pointsToRedeem || 0)));
      if (pointsUsed > 0) {
        if (req.user!.role !== 'farmer') {
          throw { status: 403, message: 'Only farmers can redeem loyalty reward points.' };
        }
        const reward = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(req.user!.id) as any;
        const availablePts = reward?.points_balance ?? 0;
        pointsUsed = Math.min(pointsUsed, availablePts, maxPointsAllowed);

        if (pointsUsed > 0) {
          const newBal = availablePts - pointsUsed;
          db.prepare(
            `UPDATE rewards SET points_balance = ?, lifetime_redeemed = lifetime_redeemed + ?, updated_at = datetime('now') WHERE farmer_id = ?`
          ).run(newBal, pointsUsed, req.user!.id);

          const ref = `EQP-${Date.now()}`;
          db.prepare(
            `INSERT INTO reward_transactions (farmer_id, event_key, reference_id, points_delta, type, description)
             VALUES (?, 'equipment_checkout', ?, ?, 'redeem', ?)`
          ).run(req.user!.id, ref, -pointsUsed, `Redeemed ${pointsUsed} pts on equipment order`);
        }
      }

      const pointsDiscountInr = pointsUsed * 2;
      const offerDiscount = Number((totalMrp - totalAfterOffer).toFixed(2));
      const finalPaid = Math.max(0, Number((totalAfterOffer - pointsDiscountInr).toFixed(2)));
      const totalDiscount = Number((offerDiscount + pointsDiscountInr).toFixed(2));

      // If buyer uses prepaid wallet, deduct atomically
      if (paymentMethod === 'Prepaid Wallet' && req.user!.role === 'buyer') {
        const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
        if (!wallet || wallet.balance < finalPaid) {
          throw { status: 400, message: 'Insufficient prepaid wallet balance for equipment order.' };
        }
        const newBal = Number((wallet.balance - finalPaid).toFixed(2));
        db.prepare(`UPDATE wallets SET balance = ?, updated_at = datetime('now') WHERE id = ?`).run(newBal, wallet.id);
        db.prepare(
          `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
           VALUES (?, ?, 'equipment_purchase', ?, ?, 'Equipment Marketplace purchase', 'completed', ?)`
        ).run(wallet.id, req.user!.id, finalPaid, `EQ-ORD-${Date.now()}`, newBal);
      }

      const orderNumber = `EQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      const orderId = Number(
        db
          .prepare(
            `INSERT INTO equipment_orders (user_id, order_number, total_mrp, points_used, discount_amount, final_paid, payment_method, order_status, delivery_address, items_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`
          )
          .run(
            req.user!.id,
            orderNumber,
            Number(totalMrp.toFixed(2)),
            pointsUsed,
            totalDiscount,
            finalPaid,
            String(paymentMethod),
            String(deliveryAddress).trim(),
            JSON.stringify(lineItems)
          ).lastInsertRowid
      );

      return db.prepare('SELECT * FROM equipment_orders WHERE id = ?').get(orderId);
    })();

    res.status(201).json({ order: orderResult, message: 'Equipment order confirmed (Simulated Payment)!' });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Equipment checkout failed.' });
  }
});

// Get user's equipment orders
router.get('/equipment/orders/my', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const productDetails = db.prepare(
    'SELECT description, image_url, category, brand FROM equipment_products WHERE id = ?'
  );
  const orders = db
    .prepare(
      `SELECT equipment_orders.*, users.name AS customer_name, users.email AS customer_email, users.mobile AS customer_mobile
       FROM equipment_orders
       JOIN users ON users.id = equipment_orders.user_id
       WHERE equipment_orders.user_id = ?
       ORDER BY equipment_orders.created_at DESC`
    )
    .all(req.user!.id)
    .map((order: any) => {
      const items = JSON.parse(order.items_json).map((item: any) => {
        const product = productDetails.get(item.id) as any;
        return {
          ...item,
          description: item.description || product?.description || '',
          image_url: item.image_url || product?.image_url || '',
          category: item.category || product?.category || '',
          brand: item.brand || product?.brand || '',
        };
      });

      return {
        ...order,
        items,
        payment_status:
          order.payment_method === 'Prepaid Wallet' ? 'Paid (simulated)' : 'Not separately tracked',
      };
    });
  res.json({ orders });
});

export default router;
