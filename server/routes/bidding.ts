import { Router } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { getDb } from '../db.ts';
import { authenticate, requireRole, rateLimit, type AuthenticatedRequest } from '../middleware/auth.ts';
import { awardFarmerPoints } from '../services/rewards.ts';
import { createNotification } from '../services/notifications.ts';

export function createBiddingRouter(io?: SocketIOServer) {
  const router = Router();

  // Place a competitive bid (Buyer only)
  router.post('/bids', authenticate, requireRole('buyer'), rateLimit(30, 60_000), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const { product_id, amount_per_kg, message = '' } = req.body || {};

    const productId = Number(product_id);
    const bidAmount = Number(amount_per_kg);

    if (!Number.isInteger(productId) || Number.isNaN(bidAmount) || bidAmount <= 0) {
      res.status(400).json({ error: 'Valid product_id and positive amount_per_kg are required.' });
      return;
    }

    try {
      const result = db.transaction(() => {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as any;
        if (!product) {
          throw { status: 404, message: 'Crop listing not found.' };
        }
        if (product.status !== 'open') {
          throw { status: 400, message: 'Bidding is closed for this listing.' };
        }
        if (product.farmer_id === req.user!.id) {
          throw { status: 403, message: 'Farmers cannot bid on their own listings.' };
        }
        if (bidAmount < product.min_price_per_kg) {
          throw {
            status: 400,
            message: `Bid must be at least the farmer's minimum acceptable price of ₹${product.min_price_per_kg}/kg.`,
          };
        }
        if (product.current_highest_bid > 0 && bidAmount <= product.current_highest_bid) {
          throw {
            status: 400,
            message: `Bid must exceed the current highest bid of ₹${product.current_highest_bid}/kg.`,
          };
        }

        const totalAmount = Number((bidAmount * product.quantity_kg).toFixed(2));
        const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(req.user!.id) as any;
        if (!wallet || wallet.balance < totalAmount) {
          throw {
            status: 400,
            message: `Insufficient prepaid wallet balance (₹${wallet?.balance?.toLocaleString('en-IN') ?? 0}) for total bid ₹${totalAmount.toLocaleString('en-IN')}. Please add funds to your wallet.`,
          };
        }

        // Find prior highest active bidder to notify them they were outbid
        const priorHighest = db
          .prepare(`SELECT buyer_id, amount_per_kg FROM bids WHERE product_id = ? AND status = 'active' ORDER BY amount_per_kg DESC LIMIT 1`)
          .get(productId) as { buyer_id: number; amount_per_kg: number } | undefined;

        db.prepare(`UPDATE bids SET status = 'outbid' WHERE product_id = ? AND status = 'active'`).run(productId);

        const bidId = Number(
          db
            .prepare(
              `INSERT INTO bids (product_id, buyer_id, amount_per_kg, quantity_kg, total_amount, message, status)
               VALUES (?, ?, ?, ?, ?, ?, 'active')`
            )
            .run(productId, req.user!.id, bidAmount, product.quantity_kg, totalAmount, String(message).trim()).lastInsertRowid
        );

        db.prepare(`UPDATE products SET current_highest_bid = ? WHERE id = ?`).run(bidAmount, productId);

        // Notify farmer
        db.prepare(
          `INSERT INTO notifications (user_id, title, message, type, related_id)
           VALUES (?, ?, ?, 'bid', ?)`
        ).run(
          product.farmer_id,
          `New Highest Bid on ${product.crop_name}`,
          `${req.user!.name} bid ₹${bidAmount}/kg (₹${totalAmount.toLocaleString('en-IN')} total) for ${product.quantity_kg} kg ${product.crop_name}.`,
          productId
        );

        // Notify outbid buyer if different
        if (priorHighest && priorHighest.buyer_id !== req.user!.id) {
          db.prepare(
            `INSERT INTO notifications (user_id, title, message, type, related_id)
             VALUES (?, ?, ?, 'outbid', ?)`
          ).run(
            priorHighest.buyer_id,
            `You were outbid on ${product.crop_name}`,
            `A buyer placed ₹${bidAmount}/kg on ${product.crop_name} (${product.quantity_kg} kg). Raise your bid to stay leading.`,
            productId
          );
        }

        const createdBid = db
          .prepare(
            `SELECT b.*, u.name as buyer_name, u.district as buyer_district, u.is_verified as buyer_verified,
                    bp.company_name, bp.business_type
             FROM bids b
             JOIN users u ON b.buyer_id = u.id
             LEFT JOIN buyer_profiles bp ON u.id = bp.user_id
             WHERE b.id = ?`
          )
          .get(bidId);

        return { createdBid, productId, farmerId: product.farmer_id, priorBuyerId: priorHighest?.buyer_id, bidAmount, totalAmount };
      })();

      if (io) {
        io.to(`listing:${result.productId}`).emit('bid:placed', {
          productId: result.productId,
          bid: result.createdBid,
          currentHighestBid: result.bidAmount,
        });
        io.to(`user:${result.farmerId}`).emit('notification:new', {
          title: 'New Competitive Bid',
          productId: result.productId,
          amountPerKg: result.bidAmount,
        });
        if (result.priorBuyerId && result.priorBuyerId !== req.user!.id) {
          io.to(`user:${result.priorBuyerId}`).emit('notification:new', {
            title: 'Outbid Alert',
            productId: result.productId,
            amountPerKg: result.bidAmount,
          });
        }
      }

      res.status(201).json({ bid: result.createdBid, message: 'Bid placed successfully!' });
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Failed to place bid.' });
    }
  });

  // Accept a bid (Farmer owner only — atomic closing, wallet deduction, transaction receipt, reward points)
  router.post('/bids/:bidId/accept', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const bidId = Number(req.params.bidId);

    if (!Number.isInteger(bidId)) {
      res.status(400).json({ error: 'Invalid bid ID.' });
      return;
    }

    try {
      const outcome = db.transaction(() => {
        const bid = db.prepare('SELECT * FROM bids WHERE id = ?').get(bidId) as any;
        if (!bid) throw { status: 404, message: 'Bid not found.' };

        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(bid.product_id) as any;
        if (!product) throw { status: 404, message: 'Listing not found.' };
        if (product.farmer_id !== req.user!.id) {
          throw { status: 403, message: 'Only the listing owner can accept a bid.' };
        }
        if (product.status !== 'open') {
          throw { status: 409, message: 'This listing is already closed or sold. Duplicate acceptance blocked.' };
        }
        if (bid.status === 'rejected' || bid.status === 'accepted') {
          throw { status: 400, message: `Cannot accept a bid in status '${bid.status}'.` };
        }

        const existingTx = db.prepare('SELECT id FROM transactions WHERE product_id = ?').get(product.id);
        if (existingTx) {
          throw { status: 409, message: 'A transaction has already been recorded for this listing.' };
        }

        // Atomic buyer prepaid wallet check and debit
        const buyerWallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(bid.buyer_id) as any;
        if (!buyerWallet || buyerWallet.balance < bid.total_amount) {
          throw {
            status: 400,
            message: 'Buyer wallet currently has insufficient funds to settle this bid. Ask buyer to top up or choose another bid.',
          };
        }

        const newBuyerBalance = Number((buyerWallet.balance - bid.total_amount).toFixed(2));
        db.prepare(`UPDATE wallets SET balance = ?, updated_at = datetime('now') WHERE id = ?`).run(
          newBuyerBalance,
          buyerWallet.id
        );

        const receiptNumber = `RCP-${new Date().getFullYear()}-${String(product.id).padStart(4, '0')}-${bid.id}`;

        const txId = Number(
          db
            .prepare(
              `INSERT INTO transactions (product_id, bid_id, farmer_id, buyer_id, final_price_per_kg, quantity_kg, total_amount, payment_status, receipt_number)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'completed', ?)`
            )
            .run(
              product.id,
              bid.id,
              product.farmer_id,
              bid.buyer_id,
              bid.amount_per_kg,
              bid.quantity_kg,
              bid.total_amount,
              receiptNumber
            ).lastInsertRowid
        );

        db.prepare(
          `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
           VALUES (?, ?, 'payment', ?, ?, ?, 'completed', ?)`
        ).run(
          buyerWallet.id,
          bid.buyer_id,
          bid.total_amount,
          receiptNumber,
          `Escrow settlement for ${bid.quantity_kg} kg ${product.crop_name} (Listing #${product.id})`,
          newBuyerBalance
        );

        // Close listing and mark accepted / rejected bids
        db.prepare(`UPDATE products SET status = 'sold', current_highest_bid = ?, closed_at = datetime('now') WHERE id = ?`).run(
          bid.amount_per_kg,
          product.id
        );
        db.prepare(`UPDATE bids SET status = 'accepted' WHERE id = ?`).run(bid.id);
        db.prepare(`UPDATE bids SET status = 'rejected' WHERE product_id = ? AND id != ?`).run(product.id, bid.id);

        // Award farmer reward points (preventing duplicate award)
        const rewardResult = awardFarmerPoints(
          db,
          product.farmer_id,
          'transaction_completed',
          `tx_${product.id}`,
          `Completed sale of ${bid.quantity_kg} kg ${product.crop_name} (${receiptNumber})`
        );

        // Notify buyer & farmer
        db.prepare(
          `INSERT INTO notifications (user_id, title, message, type, related_id) VALUES (?, ?, ?, 'accepted', ?)`
        ).run(
          bid.buyer_id,
          `Bid Accepted — ${product.crop_name}`,
          `Farmer accepted your ₹${bid.amount_per_kg}/kg bid. ₹${bid.total_amount.toLocaleString('en-IN')} was deducted from your wallet; balance: ₹${newBuyerBalance.toLocaleString('en-IN')}. Receipt: ${receiptNumber}.`,
          product.id
        );
        createNotification(db, {
          userId: bid.buyer_id,
          title: `Wallet payment deducted: ₹${bid.total_amount.toLocaleString('en-IN')}`,
          message: `₹${bid.total_amount.toLocaleString('en-IN')} was deducted for your accepted ${product.crop_name} bid. New balance: ₹${newBuyerBalance.toLocaleString('en-IN')}.`,
          type: 'wallet',
        });

        const txRecord = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txId);
        return {
          transaction: txRecord,
          productId: product.id,
          buyerId: bid.buyer_id,
          rewardResult,
          receiptNumber,
        };
      })();

      if (io) {
        io.to(`listing:${outcome.productId}`).emit('listing:closed', {
          productId: outcome.productId,
          status: 'sold',
          transaction: outcome.transaction,
        });
        io.to(`user:${outcome.buyerId}`).emit('notification:new', {
          title: 'Bid Accepted & Settled',
          productId: outcome.productId,
          receiptNumber: outcome.receiptNumber,
        });
      }

      res.json({
        ...outcome,
        message: 'Bid accepted! Listing closed, transaction recorded, buyer wallet settled, and reward points awarded.',
      });
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Failed to accept bid.' });
    }
  });

  // Reject a specific bid (Farmer owner only)
  router.post('/bids/:bidId/reject', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const bidId = Number(req.params.bidId);
    const bid = db.prepare('SELECT * FROM bids WHERE id = ?').get(bidId) as any;
    if (!bid) {
      res.status(404).json({ error: 'Bid not found.' });
      return;
    }
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(bid.product_id) as any;
    if (!product || product.farmer_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the listing owner can reject bids.' });
      return;
    }
    if (bid.status === 'accepted') {
      res.status(400).json({ error: 'Cannot reject an already accepted bid.' });
      return;
    }

    db.prepare(`UPDATE bids SET status = 'rejected' WHERE id = ?`).run(bidId);
    const topActive = db
      .prepare(`SELECT amount_per_kg FROM bids WHERE product_id = ? AND status = 'active' ORDER BY amount_per_kg DESC LIMIT 1`)
      .get(product.id) as { amount_per_kg: number } | undefined;
    db.prepare(`UPDATE products SET current_highest_bid = ? WHERE id = ?`).run(topActive?.amount_per_kg ?? 0, product.id);

    if (io) {
      io.to(`listing:${product.id}`).emit('bid:rejected', {
        productId: product.id,
        bidId,
        currentHighestBid: topActive?.amount_per_kg ?? 0,
      });
    }

    res.json({ ok: true, message: 'Bid rejected.' });
  });

  // Buyer Dashboard: bids, purchases, wallet summary
  router.get('/buyer/dashboard', authenticate, requireRole('buyer'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const buyerId = req.user!.id;

    const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(buyerId) as any;
    const bids = db
      .prepare(
        `SELECT b.*, p.crop_name, p.variety, p.district, p.status as listing_status, p.current_highest_bid,
                u.name as farmer_name
         FROM bids b
         JOIN products p ON b.product_id = p.id
         JOIN users u ON p.farmer_id = u.id
         WHERE b.buyer_id = ?
         ORDER BY b.created_at DESC`
      )
      .all(buyerId) as any[];

    const purchases = db
      .prepare(
        `SELECT t.*, p.crop_name, p.variety, p.location, u.name as farmer_name, u.mobile as farmer_mobile
         FROM transactions t
         JOIN products p ON t.product_id = p.id
         JOIN users u ON t.farmer_id = u.id
         WHERE t.buyer_id = ?
         ORDER BY t.created_at DESC`
      )
      .all(buyerId) as any[];

    res.json({
      wallet,
      bids,
      purchases,
      stats: {
        walletBalance: wallet?.balance ?? 0,
        activeBids: bids.filter((b) => b.status === 'active').length,
        acceptedBids: bids.filter((b) => b.status === 'accepted').length,
        totalSpent: purchases.reduce((sum, p) => sum + p.total_amount, 0),
        lowBalanceAlert: (wallet?.balance ?? 0) < 15000,
      },
    });
  });

  return router;
}
