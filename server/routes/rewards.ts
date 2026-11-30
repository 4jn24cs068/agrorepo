import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

// Get farmer rewards balance, rules, and points history
router.get('/rewards', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const farmerId = req.user!.id;

  db.prepare(
    `INSERT OR IGNORE INTO rewards (farmer_id, points_balance, lifetime_earned, lifetime_redeemed, tier)
     VALUES (?, 0, 0, 0, 'Seedling')`
  ).run(farmerId);

  const account = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(farmerId);
  const rules = db.prepare('SELECT * FROM reward_rules WHERE is_active = 1 ORDER BY points DESC').all();
  const history = db
    .prepare('SELECT * FROM reward_transactions WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(farmerId);

  const equipmentOffers = db
    .prepare('SELECT * FROM equipment_products WHERE is_sponsored = 1 OR max_points_redeemable > 0 ORDER BY discount_percent DESC')
    .all();

  res.json({
    account,
    rules,
    history,
    equipmentOffers,
    pointValueInr: 2, // 1 loyalty point = ₹2 equipment discount credit (simulated loyalty credit, not cash)
  });
});

// Redeem loyalty points for an equipment store voucher
router.post('/rewards/redeem', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { points, offerTitle = 'Equipment Marketplace Loyalty Credit' } = req.body || {};
  const pts = Math.floor(Number(points));

  if (Number.isNaN(pts) || pts < 50) {
    res.status(400).json({ error: 'Minimum redemption is 50 loyalty points.' });
    return;
  }

  try {
    const result = db.transaction(() => {
      const account = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(req.user!.id) as any;
      if (!account || account.points_balance < pts) {
        throw { status: 400, message: 'Insufficient reward points balance.' };
      }

      const newBalance = account.points_balance - pts;
      const newRedeemed = account.lifetime_redeemed + pts;
      const voucherCode = `AGRI-${req.user!.id}-${Date.now().toString().slice(-5)}`;

      db.prepare(
        `UPDATE rewards SET points_balance = ?, lifetime_redeemed = ?, updated_at = datetime('now') WHERE farmer_id = ?`
      ).run(newBalance, newRedeemed, req.user!.id);

      db.prepare(
        `INSERT INTO reward_transactions (farmer_id, event_key, reference_id, points_delta, type, description)
         VALUES (?, 'voucher_redemption', ?, ?, 'redeem', ?)`
      ).run(req.user!.id, voucherCode, -pts, `Redeemed ${pts} pts for ${offerTitle} (${voucherCode})`);

      return { newBalance, voucherCode, discountValueInr: pts * 2 };
    })();

    res.json({
      ...result,
      message: `Redeemed ${pts} loyalty points for a ₹${result.discountValueInr} equipment voucher (${result.voucherCode}).`,
    });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Redemption failed.' });
  }
});

export default router;
