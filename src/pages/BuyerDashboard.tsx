import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Gavel, Download, Wallet, AlertTriangle, ArrowRight } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { downloadTransactionReceiptPdf } from '../utils/pdfReceipt';
import type { Bid, TransactionRecord } from '../types';

export function BuyerDashboard() {
  const { user, apiFetch, t } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [data, setData] = useState<{
    stats: any;
    bids: Bid[];
    purchases: TransactionRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadBuyer = useCallback(async () => {
    try {
      const res = await apiFetch('/api/buyer/dashboard');
      setData(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'buyer') {
      navigate('/');
      return;
    }
    loadBuyer();
  }, [user, navigate, loadBuyer]);

  useEffect(() => {
    if (!socket) return;
    const handler = () => loadBuyer();
    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [socket, loadBuyer]);

  if (loading) {
    return (
      <AppLayout title={t('buyerDashboardTitle')}>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </AppLayout>
    );
  }

  const stats = data?.stats || {};

  return (
    <AppLayout title={t('buyerDashboardTitle')}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Welcome, {user?.name}</h2>
            <p className="text-xs text-slate-500 mt-0.5">Track active farmgate bids, prepaid escrow balance, and receipts</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/wallet"
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold rounded-lg"
            >
              <Wallet className="w-4 h-4 text-emerald-700" />
              <span>Manage Wallet</span>
            </Link>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
            >
              <span>Browse Produce Lots</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {stats.lowBalanceAlert && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>Low prepaid wallet balance. Add simulated funds to continue bidding on bulk lots.</span>
            </div>
            <Link to="/wallet" className="text-xs font-semibold text-amber-900 underline shrink-0">
              Top Up Wallet
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Available Wallet Balance</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              ₹{(stats.walletBalance ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Leading Active Bids</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats.activeBids ?? 0}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Accepted Orders</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats.acceptedBids ?? 0}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Total Settled Volume</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              ₹{(stats.totalSpent ?? 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* My Bids */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-4">My Bidding Activity</h3>
          {!data?.bids?.length ? (
            <p className="text-sm text-slate-500">You have not placed any bids yet. Visit the Marketplace to start.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="pb-2 font-medium">Crop Lot</th>
                    <th className="pb-2 font-medium">Farmer</th>
                    <th className="pb-2 font-medium text-right">My Bid</th>
                    <th className="pb-2 font-medium text-right">Total</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.bids.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 font-semibold text-slate-900">
                        {b.crop_name} ({b.quantity_kg} kg)
                      </td>
                      <td className="py-3 text-slate-600">{b.farmer_name}</td>
                      <td className="py-3 text-right font-mono font-bold tabular-nums">₹{b.amount_per_kg}/kg</td>
                      <td className="py-3 text-right font-mono tabular-nums">₹{b.total_amount.toLocaleString('en-IN')}</td>
                      <td className="py-3 text-xs font-semibold uppercase">
                        <span
                          className={
                            b.status === 'active' || b.status === 'accepted'
                              ? 'text-emerald-700'
                              : b.status === 'outbid'
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }
                        >
                          {b.status === 'active' ? 'Leading' : b.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => navigate(`/bidding/${b.product_id}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded-md"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          <span>{b.listing_status === 'open' ? 'View / Raise' : 'View'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Purchase History & PDF Receipts */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-4">Accepted Purchases & Receipts</h3>
          {!data?.purchases?.length ? (
            <p className="text-sm text-slate-500">No finalized purchases yet.</p>
          ) : (
            <div className="space-y-3">
              {data.purchases.map((tx) => (
                <div key={tx.id} className="p-4 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {tx.crop_name} — {tx.quantity_kg} kg · Receipt {tx.receipt_number}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Farmer: {tx.farmer_name} ({tx.farmer_mobile}) · {tx.location}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                      ₹{tx.total_amount.toLocaleString('en-IN')}
                    </span>
                    <button
                      onClick={() => downloadTransactionReceiptPdf(tx)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF Receipt</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
