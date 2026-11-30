import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Gavel,
  CheckCircle2,
  XCircle,
  MapPin,
  Phone,
  Download,
  RefreshCw,
  AlertCircle,
  Wallet,
  ArrowLeft,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { CropVisual } from '../components/CropVisual';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { downloadTransactionReceiptPdf } from '../utils/pdfReceipt';
import type { Product, Bid, TransactionRecord } from '../types';

export function LiveBiddingPage() {
  const { id } = useParams();
  const productId = Number(id || 1);
  const { user, apiFetch, t } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();

  const [product, setProduct] = useState<(Product & { farm_size_acres?: number; soil_type?: string; irrigation_type?: string }) | null>(null);
  const [images, setImages] = useState<Array<{ id: number; image_url: string }>>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [transaction, setTransaction] = useState<TransactionRecord | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [bidAmount, setBidAmount] = useState('');
  const [bidMessage, setBidMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadLot = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${productId}`);
      if (!res.ok) {
        setProduct(null);
        return;
      }
      const data = await res.json();
      setProduct(data.product);
      setImages(data.images || []);
      setBids(data.bids || []);
      setTransaction(data.transaction || null);

      const minNext =
        data.product.current_highest_bid > 0
          ? Number((data.product.current_highest_bid + 1).toFixed(2))
          : data.product.min_price_per_kg;
      setBidAmount((prev) => (prev ? prev : String(minNext)));
    } catch {
      // ignore transient poll errors
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    setLoading(true);
    setBidAmount('');
    loadLot();
  }, [loadLot]);

  useEffect(() => {
    if (user?.role === 'buyer') {
      apiFetch<{ wallet: { balance: number } }>('/api/wallet')
        .then((d) => setWalletBalance(d.wallet.balance))
        .catch(() => {});
    }
  }, [user, apiFetch]);

  useEffect(() => {
    if (socket && connected) {
      socket.emit('join:listing', productId);

      const onBidPlaced = (payload: any) => {
        if (Number(payload.productId) === productId) {
          loadLot();
          if (payload.bid?.amount_per_kg) {
            setBidAmount(String(Number((payload.bid.amount_per_kg + 1).toFixed(2))));
          }
        }
      };

      const onListingClosed = (payload: any) => {
        if (Number(payload.productId) === productId) {
          loadLot();
          setFeedback({
            type: 'success',
            text: 'Auction closed! The farmer accepted a bid and the transaction is finalized.',
          });
        }
      };

      const onBidRejected = (payload: any) => {
        if (Number(payload.productId) === productId) {
          loadLot();
        }
      };

      socket.on('bid:placed', onBidPlaced);
      socket.on('listing:closed', onListingClosed);
      socket.on('bid:rejected', onBidRejected);

      return () => {
        socket.emit('leave:listing', productId);
        socket.off('bid:placed', onBidPlaced);
        socket.off('listing:closed', onListingClosed);
        socket.off('bid:rejected', onBidRejected);
      };
    }

    const timer = setInterval(loadLot, 5000);
    return () => clearInterval(timer);
  }, [socket, connected, productId, loadLot]);

  const handlePlaceBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/auth');
      return;
    }
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/bids', {
        method: 'POST',
        body: JSON.stringify({
          product_id: productId,
          amount_per_kg: Number(bidAmount),
          message: bidMessage,
        }),
      });
      setFeedback({ type: 'success', text: res.message || 'Competitive bid placed!' });
      setBidMessage('');
      await loadLot();
      if (user.role === 'buyer') {
        const w = await apiFetch<{ wallet: { balance: number } }>('/api/wallet');
        setWalletBalance(w.wallet.balance);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptBid = async (bidId: number) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/bids/${bidId}/accept`, { method: 'POST' });
      setFeedback({ type: 'success', text: res.message });
      await loadLot();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectBid = async (bidId: number) => {
    setFeedback(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/bids/${bidId}/reject`, { method: 'POST' });
      setFeedback({ type: 'success', text: 'Bid rejected.' });
      await loadLot();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Live Competitive Bidding">
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </AppLayout>
    );
  }

  if (!product) {
    return (
      <AppLayout title="Live Competitive Bidding">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">Crop listing not found.</p>
          <Link to="/marketplace" className="mt-4 inline-block text-sm font-semibold text-emerald-700 hover:underline">
            Return to Marketplace
          </Link>
        </div>
      </AppLayout>
    );
  }

  const isOwner = user?.role === 'farmer' && user.id === product.farmer_id;
  const isBuyer = user?.role === 'buyer';
  const chartData = [...bids]
    .reverse()
    .map((b, idx) => ({
      step: `#${idx + 1}`,
      time: new Date(b.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      price: b.amount_per_kg,
      buyer: b.company_name || b.buyer_name,
    }));

  const proposedTotal = (Number(bidAmount) || 0) * product.quantity_kg;
  const activeHighest = product.current_highest_bid > 0 ? product.current_highest_bid : product.min_price_per_kg;
  const spreadAboveFloor = product.current_highest_bid > 0 ? product.current_highest_bid - product.min_price_per_kg : 0;

  return (
    <AppLayout title={`Live Auction #${product.id} · ${product.crop_name}`}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Marketplace</span>
          </Link>

          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'}`} />
              <span>{connected ? 'WebSocket Real-Time Feed Active' : 'Polling Fallback (5s)'}</span>
            </span>
            <button
              onClick={loadLot}
              className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* High-Contrast Dark Forest Auction Ticker Banner */}
        <div className="bg-[#0F291E] text-white rounded-2xl p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <p className="text-xs text-emerald-200/80">{t('currentHighestBid')}</p>
            <p className="mt-1 font-mono text-3xl font-bold text-emerald-300 tabular-nums">
              {product.current_highest_bid > 0 ? `₹${product.current_highest_bid.toFixed(2)}/kg` : 'Awaiting Bid'}
            </p>
            <p className="text-xs text-emerald-100/80 mt-0.5 font-mono tabular-nums">
              {spreadAboveFloor > 0 ? `+₹${spreadAboveFloor.toFixed(2)}/kg above floor` : `Floor ₹${product.min_price_per_kg}/kg`}
            </p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Estimated Lot Value</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              ₹{Math.round(activeHighest * product.quantity_kg).toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-emerald-100/80 mt-0.5">{product.quantity_kg.toLocaleString('en-IN')} kg · {product.quality_grade}</p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Farmer Target / Floor</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              ₹{product.expected_price_per_kg} <span className="text-sm font-normal text-emerald-200/70">/ ₹{product.min_price_per_kg}</span>
            </p>
            <p className="text-xs text-emerald-100/80 mt-0.5">Target vs Minimum per kg</p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Auction Status</p>
            <p className="mt-1 font-display text-2xl font-bold capitalize">
              {product.status === 'open' ? 'Live Bidding' : 'Settled & Closed'}
            </p>
            <p className="text-xs text-emerald-100/80 mt-0.5 font-mono tabular-nums">{bids.length} total bids recorded</p>
          </div>
        </div>

        {/* Settled / Closed Banner */}
        {product.status !== 'open' && transaction && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Lot Sold & Closed — Receipt {transaction.receipt_number}
                </h2>
                <p className="text-sm text-slate-700 mt-0.5">
                  Final accepted rate: <strong className="font-mono">₹{transaction.final_price_per_kg}/kg</strong> · Total settlement:{' '}
                  <strong className="font-mono">₹{transaction.total_amount.toLocaleString('en-IN')}</strong>. Further bidding is locked.
                </p>
              </div>
            </div>
            <button
              onClick={() =>
                downloadTransactionReceiptPdf({
                  ...transaction,
                  crop_name: product.crop_name,
                  variety: product.variety,
                  location: product.location,
                  district: product.district,
                  farmer_name: product.farmer_name,
                  farmer_mobile: product.farmer_mobile,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF Receipt</span>
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Produce Info + Price Chart */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <CropVisual
                    imageUrl={images[0]?.image_url || product.primary_image}
                    title={product.crop_name}
                    category={product.category}
                    className="h-56 sm:h-full w-full"
                  />
                </div>
                <div className="sm:col-span-7 p-5 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-slate-500">
                      {product.category} · {product.quality_grade} · Harvested {product.harvest_date}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
                      {product.crop_name} — {product.variety}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">{product.description}</p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>{product.location}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-700">
                      <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>
                        {product.farmer_name} ({product.farmer_mobile})
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Real-Time Bid Price Progression (₹/kg)
                  </h3>
                  <p className="text-xs text-slate-500">Live auction tick history across competing buyers</p>
                </div>
                <span className="font-mono text-xs text-slate-600 tabular-nums">{bids.length} total bids</span>
              </div>

              {chartData.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  Waiting for the opening competitive bid...
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="bidGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#15803d" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#15803d" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E8" />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis
                        domain={['dataMin - 2', 'dataMax + 2']}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        tickFormatter={(v) => `₹${v}`}
                      />
                      <Tooltip
                        formatter={(value: any) => [`₹${value}/kg`, 'Bid Price']}
                        labelFormatter={(label, payload) =>
                          `${label} · ${payload?.[0]?.payload?.buyer || 'Buyer'}`
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="price"
                        stroke="#15803d"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#bidGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Action Panel + Live Orderbook */}
          <div className="lg:col-span-5 space-y-6">
            {product.status === 'open' && !isOwner && (
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {t('placeBid')}
                  </h3>
                  {isBuyer && walletBalance !== null && (
                    <div className="flex items-center gap-1.5 text-xs font-mono text-slate-700">
                      <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Wallet: ₹{walletBalance.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </div>

                {!user ? (
                  <div className="p-4 bg-[#F5F8F5] border border-slate-200 rounded-lg text-center space-y-3">
                    <p className="text-xs text-slate-600">
                      Sign in as a Buyer (e.g., Buyer 1 or Buyer 2 demo accounts) to place competitive bids.
                    </p>
                    <Link
                      to="/auth"
                      className="inline-flex items-center px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg"
                    >
                      Sign In to Bid
                    </Link>
                  </div>
                ) : !isBuyer ? (
                  <div className="p-4 bg-[#F5F8F5] border border-slate-200 rounded-lg text-xs text-slate-600">
                    Signed in as <strong>{user.role}</strong>. Switch to a Buyer account to place competitive bids.
                  </div>
                ) : (
                  <form onSubmit={handlePlaceBid} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Your Bid Rate (₹ per kg)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          required
                          min={
                            product.current_highest_bid > 0
                              ? product.current_highest_bid + 0.5
                              : product.min_price_per_kg
                          }
                          value={bidAmount}
                          onChange={(e) => setBidAmount(e.target.value)}
                          className="flex-1 px-3.5 py-2.5 font-mono text-base font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                        />
                        {[1, 2, 5].map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() => {
                              const base =
                                product.current_highest_bid > 0
                                  ? product.current_highest_bid
                                  : product.min_price_per_kg;
                              setBidAmount(String(Number((base + inc).toFixed(2))));
                            }}
                            className="px-2.5 py-2.5 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg"
                          >
                            +₹{inc}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
                        Total Lot Value ({product.quantity_kg} kg):{' '}
                        <strong className="text-slate-900">
                          ₹{proposedTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </strong>
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Pickup / Quality Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={bidMessage}
                        onChange={(e) => setBidMessage(e.target.value)}
                        placeholder="e.g., Farmgate pickup within 24 hours"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <Gavel className="w-4 h-4" />
                      <span>{submitting ? 'Submitting Bid...' : 'Submit Live Bid'}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-bold text-slate-900">Live Bid Orderbook</h3>
                <span className="text-xs text-slate-500">Highest first</span>
              </div>

              {bids.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No bids placed yet. Minimum acceptable price is ₹{product.min_price_per_kg}/kg.
                </p>
              ) : (
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                  {bids.map((b, idx) => {
                    const ratio = Math.min(100, Math.round((b.amount_per_kg / product.expected_price_per_kg) * 100));
                    return (
                      <div
                        key={b.id}
                        className={`p-3.5 rounded-xl border ${
                          b.status === 'accepted'
                            ? 'bg-emerald-50 border-emerald-300'
                            : idx === 0 && b.status === 'active'
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-slate-50/60 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {b.company_name || b.buyer_name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {b.buyer_name} · {b.buyer_district} ·{' '}
                              {new Date(b.created_at).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                            {b.message && <p className="text-xs text-slate-600 mt-1">"{b.message}"</p>}
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                              ₹{b.amount_per_kg}/kg
                            </p>
                            <p className="font-mono text-xs text-slate-500 tabular-nums">
                              ₹{b.total_amount.toLocaleString('en-IN')}
                            </p>
                            <span
                              className={`text-[11px] font-semibold uppercase ${
                                b.status === 'accepted' || b.status === 'active'
                                  ? 'text-emerald-700'
                                  : b.status === 'rejected'
                                  ? 'text-red-600'
                                  : 'text-slate-500'
                              }`}
                            >
                              {b.status === 'active' ? 'Leading' : b.status}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              b.status === 'rejected' ? 'bg-slate-400' : 'bg-emerald-600'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>

                        {isOwner && product.status === 'open' && (b.status === 'active' || b.status === 'outbid') && (
                          <div className="mt-3 pt-3 border-t border-slate-200 flex items-center gap-2">
                            <button
                              onClick={() => handleAcceptBid(b.id)}
                              disabled={submitting}
                              className="flex-1 py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('acceptBid')}</span>
                            </button>
                            <button
                              onClick={() => handleRejectBid(b.id)}
                              disabled={submitting}
                              className="py-2 px-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{t('rejectBid')}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
