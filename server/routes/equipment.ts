import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createNotification, emitUserNotification } from '../services/notifications.ts';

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
  const {
    items,
    pointsToRedeem = 0,
    paymentMethod: requestedPaymentMethod = 'Simulated UPI / COD',
    deliveryAddress,
  } = req.body || {};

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

      const orderNumber = `EQ-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
      let paymentMethod =
        req.user!.role === 'buyer' ? 'Prepaid Wallet' : String(requestedPaymentMethod);
      let walletBalance: number | null = null;
      if (req.user!.role === 'buyer') {
        const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
        if (!wallet || wallet.balance < finalPaid) {
          throw { status: 400, message: 'Insufficient prepaid wallet balance for equipment order.' };
        }
        const newBal = Number((wallet.balance - finalPaid).toFixed(2));
        db.prepare(`UPDATE wallets SET balance = ?, updated_at = datetime('now') WHERE id = ?`).run(newBal, wallet.id);
        db.prepare(
          `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
           VALUES (?, ?, 'equipment_purchase', ?, ?, 'Equipment Marketplace purchase', 'completed', ?)`
        ).run(wallet.id, req.user!.id, finalPaid, orderNumber, newBal);
        walletBalance = newBal;
      }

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

      let notificationTitle: string | null = null;
      if (req.user!.role === 'buyer') {
        notificationTitle = `Wallet payment deducted: ₹${finalPaid.toLocaleString('en-IN')}`;
        createNotification(db, {
          userId: req.user!.id,
          title: notificationTitle,
          message: `₹${finalPaid.toLocaleString('en-IN')} was deducted for equipment order ${orderNumber}. New balance: ₹${walletBalance!.toLocaleString('en-IN')}.`,
          type: 'wallet',
        });
      }

      return {
        order: db.prepare('SELECT * FROM equipment_orders WHERE id = ?').get(orderId),
        walletBalance,
        notificationTitle,
      };
    })();

    if (orderResult.notificationTitle) {
      emitUserNotification(req.app, req.user!.id, orderResult.notificationTitle);
    }
    res.status(201).json({
      ...orderResult,
      message: req.user!.role === 'buyer'
        ? 'Equipment order confirmed and prepaid wallet charged.'
        : 'Equipment order confirmed (Simulated Payment)!',
    });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Equipment checkout failed.' });
  }
});

// Cancel a confirmed equipment order and refund the buyer's prepaid wallet.
router.post('/equipment/orders/:orderId/cancel', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const orderId = Number(req.params.orderId);
  if (!Number.isInteger(orderId) || orderId < 1) {
    res.status(400).json({ error: 'Invalid equipment order ID.' });
    return;
  }

  try {
    const outcome = db.transaction(() => {
      const order = db
        .prepare('SELECT * FROM equipment_orders WHERE id = ? AND user_id = ?')
        .get(orderId, req.user!.id) as any;
      if (!order) throw { status: 404, message: 'Equipment order not found.' };
      if (order.order_status !== 'confirmed') {
        throw { status: 409, message: 'Only confirmed equipment orders can be cancelled.' };
      }
      const isWalletRefund = req.user!.role === 'buyer' && order.payment_method === 'Prepaid Wallet';

      const statusUpdate = db
        .prepare(`UPDATE equipment_orders SET order_status = 'cancelled' WHERE id = ? AND order_status = 'confirmed'`)
        .run(orderId);
      if (statusUpdate.changes !== 1) {
        throw { status: 409, message: 'This equipment order can no longer be cancelled.' };
      }

      for (const item of JSON.parse(order.items_json) as Array<{ id: number; qty: number }>) {
        db.prepare('UPDATE equipment_products SET stock = stock + ? WHERE id = ?').run(item.qty, item.id);
      }

      let walletBalance: number | null = null;
      let notificationTitle: string;
      let notificationMessage: string;

      if (isWalletRefund) {
        const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
        if (!wallet) throw { status: 500, message: 'Wallet not found; cancellation was not completed.' };

        const refundAmount = Number(order.final_paid);
        walletBalance = Number(wallet.balance);
        if (refundAmount > 0) {
          walletBalance = Number((wallet.balance + refundAmount).toFixed(2));
          db.prepare(`UPDATE wallets SET balance = ?, updated_at = datetime('now') WHERE id = ?`).run(
            walletBalance,
            wallet.id
          );
          db.prepare(
            `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
             VALUES (?, ?, 'refund', ?, ?, ?, 'completed', ?)`
          ).run(
            wallet.id,
            req.user!.id,
            refundAmount,
            `EQ-REFUND-${order.order_number}`,
            `Refund for cancelled equipment order ${order.order_number}`,
            walletBalance
          );
        }

        notificationTitle = `Wallet refund credited: ₹${refundAmount.toLocaleString('en-IN')}`;
        notificationMessage =
          refundAmount > 0
            ? `₹${refundAmount.toLocaleString('en-IN')} for equipment order ${order.order_number} was refunded to your wallet. New balance: ₹${walletBalance.toLocaleString('en-IN')}.`
            : `Equipment order ${order.order_number} was cancelled. No wallet payment was due.`;
      } else {
        if (req.user!.role === 'farmer' && order.points_used > 0) {
          const rewards = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(req.user!.id) as any;
          if (!rewards) throw { status: 500, message: 'Reward account not found; cancellation was not completed.' };
          db.prepare(
            `UPDATE rewards
             SET points_balance = points_balance + ?,
                 lifetime_redeemed = MAX(0, lifetime_redeemed - ?),
                 updated_at = datetime('now')
             WHERE farmer_id = ?`
          ).run(order.points_used, order.points_used, req.user!.id);
          db.prepare(
            `INSERT INTO reward_transactions (farmer_id, event_key, reference_id, points_delta, type, description)
             VALUES (?, 'equipment_cancel_refund', ?, ?, 'earn', ?)`
          ).run(
            req.user!.id,
            order.order_number,
            order.points_used,
            `Restored ${order.points_used} points for cancelled equipment order`
          );
          notificationTitle = `Reward points restored: ${order.points_used}`;
          notificationMessage = `${order.points_used} points used on equipment order ${order.order_number} were restored.`;
        } else {
          notificationTitle = 'Equipment order cancelled';
          notificationMessage = `Equipment order ${order.order_number} was cancelled.`;
        }
      }

      createNotification(db, {
        userId: req.user!.id,
        title: notificationTitle,
        message: notificationMessage,
        type: 'order',
      });

      return {
        order: db.prepare('SELECT * FROM equipment_orders WHERE id = ?').get(orderId),
        walletBalance,
        notificationTitle,
        message:
          isWalletRefund
            ? `Order cancelled. ₹${Number(order.final_paid).toLocaleString('en-IN')} has been refunded to your wallet.`
            : 'Order cancelled; any redeemed reward points have been restored.',
      };
    })();

    emitUserNotification(req.app, req.user!.id, outcome.notificationTitle);
    res.json({
      order: outcome.order,
      walletBalance: outcome.walletBalance,
      message: outcome.message,
    });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Equipment order cancellation failed.' });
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
      `SELECT equipment_orders.*, users.name AS customer_name,
              CASE WHEN users.email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE users.email END AS customer_email,
              users.mobile AS customer_mobile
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
          order.order_status === 'cancelled' &&
          req.user!.role === 'buyer' &&
          order.payment_method === 'Prepaid Wallet'
            ? 'Refunded to wallet'
            : order.order_status === 'cancelled' && order.points_used > 0
              ? 'Points restored'
            : order.payment_method === 'Prepaid Wallet'
              ? 'Paid (simulated)'
              : 'Not separately tracked',
      };
    });
  res.json({ orders });
});

export default router;
