import { Router } from 'express';
import { getDb } from '../db.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

// All admin routes require 'admin' role
router.use('/admin', authenticate, requireRole('admin'));

router.get('/admin/overview', (_req, res) => {
  const db = getDb();
  const totalFarmers = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'farmer'`).get() as { c: number }).c;
  const totalBuyers = (db.prepare(`SELECT COUNT(*) as c FROM users WHERE role = 'buyer'`).get() as { c: number }).c;
  const totalListings = (db.prepare(`SELECT COUNT(*) as c FROM products`).get() as { c: number }).c;
  const activeBiddingSessions = (db.prepare(`SELECT COUNT(*) as c FROM products WHERE status = 'open'`).get() as { c: number }).c;
  const completedTransactions = (db.prepare(`SELECT COUNT(*) as c FROM transactions`).get() as { c: number }).c;
  const totalTradeVolume =
    (db.prepare(`SELECT COALESCE(SUM(total_amount), 0) as s FROM transactions`).get() as { s: number }).s;
  const totalEquipmentOrders = (db.prepare(`SELECT COUNT(*) as c FROM equipment_orders`).get() as { c: number }).c;
  const totalRewardPointsIssued =
    (db.prepare(`SELECT COALESCE(SUM(lifetime_earned), 0) as s FROM rewards`).get() as { s: number }).s;
  const totalWalletDeposits =
    (db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM wallet_transactions WHERE type = 'deposit'`).get() as { s: number }).s;
  const totalWalletPayments =
    (db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM wallet_transactions WHERE type IN ('payment', 'equipment_purchase')`).get() as { s: number }).s;

  const users = db
    .prepare(
      `SELECT id, name,
              CASE WHEN email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE email END AS email,
              role, mobile, district, preferred_language, is_verified, is_active, created_at
       FROM users ORDER BY created_at DESC`
    )
    .all();

  const recentBids = db
    .prepare(
      `SELECT b.*, p.crop_name, p.status as listing_status, u.name as buyer_name, COALESCE(bp.company_name, u.name) as company_name
       FROM bids b
       JOIN products p ON b.product_id = p.id
       JOIN users u ON b.buyer_id = u.id
       LEFT JOIN buyer_profiles bp ON u.id = bp.user_id
       ORDER BY b.created_at DESC LIMIT 30`
    )
    .all();

  const transactions = db
    .prepare(
      `SELECT t.*, p.crop_name, f.name as farmer_name, b.name as buyer_name
       FROM transactions t
       JOIN products p ON t.product_id = p.id
       JOIN users f ON t.farmer_id = f.id
       JOIN users b ON t.buyer_id = b.id
       ORDER BY t.created_at DESC LIMIT 30`
    )
    .all();

  const rewardRules = db.prepare('SELECT * FROM reward_rules ORDER BY id ASC').all();
  const equipment = db.prepare('SELECT * FROM equipment_products ORDER BY id ASC').all();
  const logs = db
    .prepare(
      `SELECT l.*, u.name as admin_name FROM admin_logs l JOIN users u ON l.admin_id = u.id ORDER BY l.created_at DESC LIMIT 30`
    )
    .all();

  res.json({
    kpis: {
      totalFarmers,
      totalBuyers,
      totalListings,
      activeBiddingSessions,
      completedTransactions,
      totalTradeVolume: Math.round(totalTradeVolume),
      totalEquipmentOrders,
      totalRewardPointsIssued,
      totalWalletDeposits: Math.round(totalWalletDeposits),
      totalWalletPayments: Math.round(totalWalletPayments),
    },
    users,
    recentBids,
    transactions,
    rewardRules,
    equipment,
    logs,
  });
});

// Verify or suspend user
router.patch('/admin/users/:id', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { is_verified, is_active } = req.body || {};

  const target = db.prepare('SELECT id, name, role FROM users WHERE id = ?').get(id) as any;
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  db.prepare(
    `UPDATE users
     SET is_verified = COALESCE(?, is_verified),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    is_verified !== undefined ? (is_verified ? 1 : 0) : null,
    is_active !== undefined ? (is_active ? 1 : 0) : null,
    id
  );

  db.prepare(
    `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details) VALUES (?, 'USER_STATUS_UPDATED', 'user', ?, ?)`
  ).run(req.user!.id, id, `Updated ${target.name} (${target.role}): verified=${is_verified}, active=${is_active}`);

  res.json({ ok: true });
});

// Update reward rule points or active status
router.patch('/admin/reward-rules/:id', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { points, is_active } = req.body || {};

  db.prepare(
    `UPDATE reward_rules
     SET points = COALESCE(?, points),
         is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(points !== undefined ? Math.max(1, Number(points)) : null, is_active !== undefined ? (is_active ? 1 : 0) : null, id);

  db.prepare(
    `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details) VALUES (?, 'REWARD_RULE_UPDATED', 'reward_rule', ?, ?)`
  ).run(req.user!.id, id, `Updated reward rule #${id}: points=${points}, active=${is_active}`);

  res.json({ ok: true });
});

// Update equipment sponsored offer / discount
router.patch('/admin/equipment/:id', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { discount_percent, sponsored_offer_text, is_sponsored, stock } = req.body || {};

  db.prepare(
    `UPDATE equipment_products
     SET discount_percent = COALESCE(?, discount_percent),
         sponsored_offer_text = COALESCE(?, sponsored_offer_text),
         is_sponsored = COALESCE(?, is_sponsored),
         stock = COALESCE(?, stock)
     WHERE id = ?`
  ).run(
    discount_percent !== undefined ? Number(discount_percent) : null,
    sponsored_offer_text !== undefined ? String(sponsored_offer_text) : null,
    is_sponsored !== undefined ? (is_sponsored ? 1 : 0) : null,
    stock !== undefined ? Number(stock) : null,
    id
  );

  db.prepare(
    `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details) VALUES (?, 'EQUIPMENT_OFFER_UPDATED', 'equipment', ?, ?)`
  ).run(req.user!.id, id, `Updated equipment #${id} discount=${discount_percent}%`);

  res.json({ ok: true });
});

// Export CSV report of platform transactions
router.get('/admin/reports/transactions.csv', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT t.receipt_number, t.created_at, p.crop_name, t.quantity_kg, t.final_price_per_kg, t.total_amount,
              f.name as farmer_name, b.name as buyer_name, t.payment_status
       FROM transactions t
       JOIN products p ON t.product_id = p.id
       JOIN users f ON t.farmer_id = f.id
       JOIN users b ON t.buyer_id = b.id
       ORDER BY t.created_at DESC`
    )
    .all() as any[];

  const header = 'Receipt Number,Date,Crop,Quantity (kg),Final Price (INR/kg),Total Amount (INR),Farmer,Buyer,Status\n';
  const body = rows
    .map((r) =>
      [r.receipt_number, r.created_at, r.crop_name, r.quantity_kg, r.final_price_per_kg, r.total_amount, `"${r.farmer_name}"`, `"${r.buyer_name}"`, r.payment_status].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="agriconnect_transactions_report.csv"');
  res.send(header + body);
});

export default router;
