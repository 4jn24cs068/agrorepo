import { useEffect, useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Award, Gift, CheckCircle2, ArrowRight } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';

export function RewardsPage() {
  const { user, apiFetch, t } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRewards = useCallback(async () => {
    try {
      const res = await apiFetch('/api/rewards');
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'farmer') {
      navigate('/');
      return;
    }
    loadRewards();
  }, [user, navigate, loadRewards]);

  const handleRedeem = async (points: number, title: string) => {
    setFeedback(null);
    setError(null);
    try {
      const res = await apiFetch('/api/rewards/redeem', {
        method: 'POST',
        body: JSON.stringify({ points, offerTitle: title }),
      });
      setFeedback(res.message);
      await loadRewards();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <AppLayout title={t('rewardsTitle')}>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </AppLayout>
    );
  }

  const acc = data?.account || { points_balance: 0, lifetime_earned: 0, lifetime_redeemed: 0, tier: 'Seedling' };

  return (
    <AppLayout title={t('rewardsTitle')}>
      <div className="space-y-6">
        <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700">
          Platform loyalty credits only (1 point = ₹2 discount credit in the Agricultural Equipment Marketplace). Not a cash loan or credit facility.
        </div>

        {feedback && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">{error}</div>
        )}

        {/* Balance Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Available Balance</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {acc.points_balance} pts
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Worth ₹{(acc.points_balance * 2).toLocaleString('en-IN')} in store</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Farmer Tier</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900">{acc.tier}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Lifetime Earned</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{acc.lifetime_earned} pts</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Lifetime Redeemed</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{acc.lifetime_redeemed} pts</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Earning Rules + Quick Redeem */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-5 h-5 text-emerald-700" />
                <h3 className="font-display text-lg font-bold text-slate-900">How You Earn Points</h3>
              </div>
              <div className="space-y-3">
                {(data?.rules || []).map((r: any) => (
                  <div key={r.id} className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 last:border-none">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{r.title}</p>
                      <p className="text-xs text-slate-500">{r.description}</p>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-700 shrink-0 tabular-nums">
                      +{r.points}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-emerald-700" />
                <h3 className="font-display text-lg font-bold text-slate-900">Redeem Loyalty Vouchers</h3>
              </div>
              <div className="space-y-2.5">
                {[
                  { pts: 100, title: '₹200 Seeds & Fertilizer Voucher' },
                  { pts: 250, title: '₹500 Irrigation & Sprayer Voucher' },
                ].map((v) => (
                  <div key={v.pts} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{v.title}</p>
                      <p className="text-xs text-slate-500 font-mono">Requires {v.pts} points</p>
                    </div>
                    <button
                      disabled={acc.points_balance < v.pts}
                      onClick={() => handleRedeem(v.pts, v.title)}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-semibold rounded-lg"
                    >
                      Redeem
                    </button>
                  </div>
                ))}
              </div>
              <Link
                to="/equipment"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <span>Or apply points directly in Equipment Store</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Points Ledger */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-4">Reward Points Ledger</h3>
            {!data?.history?.length ? (
              <p className="text-sm text-slate-500">No points recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="pb-2 font-medium">Activity</th>
                      <th className="pb-2 font-medium">Event Ref</th>
                      <th className="pb-2 font-medium text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.history.map((h: any) => (
                      <tr key={h.id}>
                        <td className="py-3 text-slate-900">{h.description}</td>
                        <td className="py-3 font-mono text-xs text-slate-500">{h.reference_id}</td>
                        <td
                          className={`py-3 text-right font-mono font-bold tabular-nums ${
                            h.points_delta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {h.points_delta >= 0 ? `+${h.points_delta}` : h.points_delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
