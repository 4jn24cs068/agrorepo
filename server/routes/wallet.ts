import { Router } from 'express';
import crypto from 'crypto';
import { getDb } from '../db.ts';
import { authenticate, requireRole, rateLimit, type AuthenticatedRequest } from '../middleware/auth.ts';
import { createNotification, emitUserNotification } from '../services/notifications.ts';

const router = Router();

// Get buyer wallet & transaction history
router.get('/wallet', authenticate, requireRole('buyer'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
  if (!wallet) {
    const wid = Number(
      db.prepare(`INSERT INTO wallets (user_id, balance, currency) VALUES (?, 0, 'INR')`).run(req.user!.id).lastInsertRowid
    );
    wallet = db.prepare('SELECT * FROM wallets WHERE id = ?').get(wid);
  }

  const transactions = db
    .prepare('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.user!.id);

  const receipts = db
    .prepare(
      `SELECT t.*, p.crop_name, p.variety, p.location, u.name as farmer_name, u.mobile as farmer_mobile,
              b.name as buyer_name, COALESCE(bp.company_name, b.name) as buyer_company
       FROM transactions t
       JOIN products p ON t.product_id = p.id
       JOIN users u ON t.farmer_id = u.id
       JOIN users b ON t.buyer_id = b.id
       LEFT JOIN buyer_profiles bp ON b.id = bp.user_id
       WHERE t.buyer_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(req.user!.id);

  res.json({
    wallet,
    lowBalanceWarning: wallet.balance < 15000,
    transactions,
    receipts,
  });
});

// Add simulated funds to prepaid buyer wallet (sandbox gateway)
router.post('/wallet/deposit', authenticate, requireRole('buyer'), rateLimit(15, 60_000), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { amount, method = 'UPI Sandbox', idempotencyKey } = req.body || {};
  const depositAmount = Number(amount);

  if (Number.isNaN(depositAmount) || depositAmount <= 0 || depositAmount > 5000000) {
    res.status(400).json({ error: 'Deposit amount must be between ₹1 and ₹50,00,000.' });
    return;
  }

  const refId = idempotencyKey
    ? `DEP-${String(idempotencyKey).replace(/[^a-zA-Z0-9_-]/g, '')}`
    : `DEP-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  try {
    const updated = db.transaction(() => {
      const duplicate = db
        .prepare('SELECT id FROM wallet_transactions WHERE user_id = ? AND reference_id = ?')
        .get(req.user!.id, refId);
      if (duplicate) {
        throw { status: 409, message: 'Duplicate deposit reference detected.' };
      }

      const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
      if (!wallet) throw { status: 404, message: 'Wallet not found.' };

      const newBalance = Number((wallet.balance + depositAmount).toFixed(2));
      db.prepare(`UPDATE wallets SET balance = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, wallet.id);

      db.prepare(
        `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
         VALUES (?, ?, 'deposit', ?, ?, ?, 'completed', ?)`
      ).run(
        wallet.id,
        req.user!.id,
        depositAmount,
        refId,
        `Simulated ${method} prepaid wallet top-up`,
        newBalance
      );

      const notificationTitle = `Wallet credited: ₹${depositAmount.toLocaleString('en-IN')}`;
      createNotification(db, {
        userId: req.user!.id,
        title: notificationTitle,
        message: `₹${depositAmount.toLocaleString('en-IN')} added to your wallet via ${method}. New balance: ₹${newBalance.toLocaleString('en-IN')}.`,
        type: 'wallet',
      });

      return { newBalance, refId, notificationTitle };
    })();

    emitUserNotification(req.app, req.user!.id, updated.notificationTitle);
    res.json({
      balance: updated.newBalance,
      referenceId: updated.refId,
      message: `₹${depositAmount.toLocaleString('en-IN')} added via simulated ${method} gateway.`,
    });
  } catch (err: any) {
    res.status(err.status || 500).json({ error: err.message || 'Wallet deposit failed.' });
  }
});

// Get receipt details for either farmer or buyer
router.get('/transactions/:receiptNumber', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT t.*, p.crop_name, p.variety, p.quality_grade, p.location, p.district,
              f.name as farmer_name, f.mobile as farmer_mobile,
              b.name as buyer_name, b.mobile as buyer_mobile,
              COALESCE(bp.company_name, b.name) as buyer_company
       FROM transactions t
       JOIN products p ON t.product_id = p.id
       JOIN users f ON t.farmer_id = f.id
       JOIN users b ON t.buyer_id = b.id
       LEFT JOIN buyer_profiles bp ON b.id = bp.user_id
       WHERE t.receipt_number = ?`
    )
    .get(req.params.receiptNumber) as any;

  if (!row) {
    res.status(404).json({ error: 'Receipt not found.' });
    return;
  }

  if (req.user!.role !== 'admin' && row.farmer_id !== req.user!.id && row.buyer_id !== req.user!.id) {
    res.status(403).json({ error: 'Not authorized to view this receipt.' });
    return;
  }

  res.json({ receipt: row });
});

export default router;
