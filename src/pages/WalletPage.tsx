import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, PlusCircle, Download, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { downloadTransactionReceiptPdf } from '../utils/pdfReceipt';
import type { TransactionRecord } from '../types';

export function WalletPage() {
  const { user, apiFetch, t } = useAuth();
  const navigate = useNavigate();

  const [wallet, setWallet] = useState<{ balance: number; updated_at: string } | null>(null);
  const [lowBalance, setLowBalance] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<TransactionRecord[]>([]);
  const [amount, setAmount] = useState('25000');
  const [method, setMethod] = useState('UPI Sandbox');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    try {
      const data = await apiFetch('/api/wallet');
      setWallet(data.wallet);
      setLowBalance(data.lowBalanceWarning);
      setTransactions(data.transactions || []);
      setReceipts(data.receipts || []);
    } catch (err: any) {
      setError(err.message);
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
    loadWallet();
  }, [user, navigate, loadWallet]);

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setError(null);
    try {
      const res = await apiFetch('/api/wallet/deposit', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), method }),
      });
      setFeedback(res.message);
      await loadWallet();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout title={t('walletTitle')}>
      <div className="space-y-6">
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
          <strong>Simulated Payment Sandbox Notice:</strong> This wallet demonstrates atomic prepaid escrow settlement for live agricultural bidding. No real banking transactions are processed.
        </div>

        {lowBalance && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3 text-sm text-red-800">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>Your prepaid wallet balance is below ₹15,000. Top up to avoid bid validation rejections.</span>
          </div>
        )}

        {feedback && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-800">{error}</div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Wallet Balance + Add Funds */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <Wallet className="w-4 h-4 text-emerald-700" />
                <span>Available Prepaid Escrow Balance</span>
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
                ₹{(wallet?.balance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-slate-500 mt-1">Currency: INR · Server-validated atomic ledger</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="font-display text-lg font-bold text-slate-900 mb-4">Add Funds (Simulated Gateway)</h3>
              <form onSubmit={handleDeposit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (INR)</label>
                  <input
                    type="number"
                    min="100"
                    max="5000000"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono text-base font-bold border border-slate-300 rounded-lg"
                  />
                  <div className="flex items-center gap-2 mt-2">
                    {[10000, 25000, 50000, 100000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(String(preset))}
                        className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 rounded"
                      >
                        +₹{(preset / 1000).toFixed(0)}k
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sandbox Payment Method</label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option>UPI Sandbox</option>
                    <option>NetBanking Sandbox</option>
                    <option>Corporate NEFT Simulator</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{submitting ? 'Processing...' : 'Deposit Simulated Funds'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Wallet Ledger */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-4">Wallet Transaction Ledger</h3>
            {transactions.length === 0 ? (
              <p className="text-sm text-slate-500">No wallet transactions yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="pb-2 font-medium">Reference</th>
                      <th className="pb-2 font-medium">Description</th>
                      <th className="pb-2 font-medium text-right">Amount</th>
                      <th className="pb-2 font-medium text-right">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => {
                      const isCredit = tx.type === 'deposit' || tx.type === 'refund';
                      return (
                        <tr key={tx.id}>
                          <td className="py-3 font-mono text-xs text-slate-600">{tx.reference_id}</td>
                          <td className="py-3 text-xs text-slate-800">{tx.description}</td>
                          <td
                            className={`py-3 text-right font-mono font-semibold tabular-nums ${
                              isCredit ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                            ₹{tx.balance_after.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {receipts.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-200">
                <h4 className="font-display text-sm font-bold text-slate-900 mb-3">Digital Trade Receipts</h4>
                <div className="space-y-2">
                  {receipts.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg text-xs">
                      <span>
                        <strong>{r.receipt_number}</strong> · {r.crop_name} ({r.quantity_kg} kg)
                      </span>
                      <button
                        onClick={() => downloadTransactionReceiptPdf(r)}
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
