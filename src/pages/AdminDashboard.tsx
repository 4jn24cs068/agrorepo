import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, CheckCircle2, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';

export function AdminDashboard() {
  const { user, token, apiFetch, t } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'users' | 'bids' | 'transactions' | 'rules' | 'equipment' | 'logs'>('users');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/overview');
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
    if (user.role !== 'admin') {
      navigate('/');
      return;
    }
    loadAdmin();
  }, [user, navigate, loadAdmin]);

  const toggleUserVerify = async (u: any) => {
    await apiFetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_verified: !u.is_verified }),
    });
    setFeedback(`Updated verification for ${u.name}.`);
    await loadAdmin();
  };

  const toggleUserActive = async (u: any) => {
    await apiFetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    setFeedback(`Updated active status for ${u.name}.`);
    await loadAdmin();
  };

  const updateRulePoints = async (rule: any, delta: number) => {
    await apiFetch(`/api/admin/reward-rules/${rule.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ points: Math.max(10, rule.points + delta) }),
    });
    setFeedback(`Updated reward points for "${rule.title}".`);
    await loadAdmin();
  };

  const updateEquipmentDiscount = async (eq: any, delta: number) => {
    await apiFetch(`/api/admin/equipment/${eq.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        discount_percent: Math.min(40, Math.max(0, eq.discount_percent + delta)),
      }),
    });
    setFeedback(`Updated simulated discount for ${eq.name}.`);
    await loadAdmin();
  };

  const downloadCsvReport = async () => {
    const res = await fetch('/api/admin/reports/transactions.csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const csv = await res.text();
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agriconnect_transactions_report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <AppLayout title={t('navAdmin')}>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </AppLayout>
    );
  }

  const k = data?.kpis || {};

  return (
    <AppLayout title="Admin Governance & Oversight Console">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Platform Telemetry & Controls</h2>
            <p className="text-xs text-slate-500">JNNCE Shivamogga Academic Project Administration</p>
          </div>
          <button
            onClick={downloadCsvReport}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
          >
            <Download className="w-4 h-4" />
            <span>Export Transactions CSV</span>
          </button>
        </div>

        {feedback && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{feedback}</span>
          </div>
        )}

        {/* 8-KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Registered Farmers', val: k.totalFarmers },
            { label: 'Registered Buyers', val: k.totalBuyers },
            { label: 'Crop Listings', val: `${k.totalListings} (${k.activeBiddingSessions} open)` },
            { label: 'Completed Sales', val: `${k.completedTransactions} · ₹${(k.totalTradeVolume || 0).toLocaleString('en-IN')}` },
            { label: 'Equipment Orders', val: k.totalEquipmentOrders },
            { label: 'Reward Points Issued', val: `${(k.totalRewardPointsIssued || 0).toLocaleString('en-IN')} pts` },
            { label: 'Wallet Deposits (Sim)', val: `₹${(k.totalWalletDeposits || 0).toLocaleString('en-IN')}` },
            { label: 'Wallet Settlements', val: `₹${(k.totalWalletPayments || 0).toLocaleString('en-IN')}` },
          ].map((item) => (
            <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">{item.val}</p>
            </div>
          ))}
        </div>

        {/* Segmented Admin Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            ['users', 'Users & KYC'],
            ['bids', 'Live Bid Monitor'],
            ['transactions', 'Transactions'],
            ['rules', 'Reward Rules'],
            ['equipment', 'Equipment Offers'],
            ['logs', 'Audit Logs'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key as any)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                tab === key ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab Views */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
          {tab === 'users' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">User</th>
                  <th className="pb-2 font-medium">Role</th>
                  <th className="pb-2 font-medium">District</th>
                  <th className="pb-2 font-medium">KYC</th>
                  <th className="pb-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.users || []).map((u: any) => (
                  <tr key={u.id}>
                    <td className="py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="py-3 capitalize text-xs font-medium">{u.role}</td>
                    <td className="py-3 text-xs text-slate-600">{u.district}</td>
                    <td className="py-3 text-xs">
                      <span className={u.is_verified ? 'text-emerald-700 font-semibold' : 'text-amber-600'}>
                        {u.is_verified ? 'Verified' : 'Pending'}
                      </span>
                    </td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        onClick={() => toggleUserVerify(u)}
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50"
                      >
                        {u.is_verified ? 'Unverify' : 'Verify'}
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          onClick={() => toggleUserActive(u)}
                          className="px-2.5 py-1 text-xs border border-slate-300 rounded hover:bg-slate-50"
                        >
                          {u.is_active ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'bids' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">Crop</th>
                  <th className="pb-2 font-medium">Buyer</th>
                  <th className="pb-2 font-medium text-right">Rate</th>
                  <th className="pb-2 font-medium text-right">Total</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recentBids || []).map((b: any) => (
                  <tr key={b.id}>
                    <td className="py-3 font-medium text-slate-900">{b.crop_name}</td>
                    <td className="py-3 text-slate-600">{b.company_name || b.buyer_name}</td>
                    <td className="py-3 text-right font-mono tabular-nums">₹{b.amount_per_kg}/kg</td>
                    <td className="py-3 text-right font-mono tabular-nums">₹{b.total_amount.toLocaleString('en-IN')}</td>
                    <td className="py-3 text-xs uppercase font-semibold">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'transactions' && (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">Receipt</th>
                  <th className="pb-2 font-medium">Crop</th>
                  <th className="pb-2 font-medium">Farmer → Buyer</th>
                  <th className="pb-2 font-medium text-right">Quantity</th>
                  <th className="pb-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.transactions || []).map((tx: any) => (
                  <tr key={tx.id}>
                    <td className="py-3 font-mono text-xs">{tx.receipt_number}</td>
                    <td className="py-3 font-medium">{tx.crop_name}</td>
                    <td className="py-3 text-xs text-slate-600">
                      {tx.farmer_name} → {tx.buyer_name}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">{tx.quantity_kg} kg</td>
                    <td className="py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      ₹{tx.total_amount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'rules' && (
            <div className="space-y-3">
              {(data?.rewardRules || []).map((r: any) => (
                <div key={r.id} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">{r.title}</p>
                    <p className="text-xs text-slate-500">{r.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => updateRulePoints(r, -25)} className="px-2 py-1 border border-slate-300 rounded text-xs">
                      -25
                    </button>
                    <span className="font-mono font-bold text-emerald-700 w-16 text-center">{r.points} pts</span>
                    <button onClick={() => updateRulePoints(r, 25)} className="px-2 py-1 border border-slate-300 rounded text-xs">
                      +25
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'equipment' && (
            <div className="space-y-3">
              {(data?.equipment || []).map((eq: any) => (
                <div key={eq.id} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">{eq.name}</p>
                    <p className="text-xs text-slate-500">
                      {eq.category} · MRP ₹{eq.price.toLocaleString('en-IN')} · Stock: {eq.stock}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => updateEquipmentDiscount(eq, -5)} className="px-2 py-1 border border-slate-300 rounded text-xs">
                      -5%
                    </button>
                    <span className="font-mono font-bold text-emerald-700 w-16 text-center">{eq.discount_percent}% off</span>
                    <button onClick={() => updateEquipmentDiscount(eq, 5)} className="px-2 py-1 border border-slate-300 rounded text-xs">
                      +5%
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'logs' && (
            <div className="space-y-2.5">
              {(data?.logs || []).map((l: any) => (
                <div key={l.id} className="p-3 bg-slate-50 rounded-lg text-xs flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>
                      <strong>{l.action}</strong> — {l.details}
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">{l.admin_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
