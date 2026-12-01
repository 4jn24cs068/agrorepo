import React, { useEffect, useState } from 'react';
import { ShoppingCart, Plus, Minus, Package, CheckCircle2, Scale, X, FileText } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { CropVisual } from '../components/CropVisual';
import { EquipmentOrderReceipt } from '../components/EquipmentOrderReceipt';
import { useAuth } from '../context/AuthContext';
import type { EquipmentOrder, EquipmentProduct } from '../types';

const CATEGORIES = [
  'All',
  'Irrigation equipment',
  'Tractors and machinery',
  'Sprayers',
  'Seeds',
  'Fertilizers',
  'Farming tools',
  'Harvesting equipment',
];

export function EquipmentStorePage() {
  const { user, apiFetch, t } = useAuth();
  const [items, setItems] = useState<EquipmentProduct[]>([]);
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<Array<{ product: EquipmentProduct; qty: number }>>([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsToUse, setPointsToUse] = useState(0);
  const [deliveryAddress, setDeliveryAddress] = useState(user?.location || 'Shivamogga Taluk, Karnataka');
  const [paymentMethod, setPaymentMethod] = useState('Simulated UPI / COD');
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [orders, setOrders] = useState<EquipmentOrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<EquipmentOrder | null>(null);
  const [activeTab, setActiveTab] = useState<'catalog' | 'orders'>('catalog');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);

  const loadStore = async () => {
    const params = category !== 'All' ? `?category=${encodeURIComponent(category)}` : '';
    const res = await fetch(`/api/equipment${params}`);
    const data = await res.json();
    setItems(data.equipment || []);
  };

  useEffect(() => {
    loadStore();
  }, [category]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ orders: EquipmentOrder[] }>('/api/equipment/orders/my')
      .then((d) => setOrders(d.orders || []))
      .catch(() => {});

    if (user.role === 'buyer') {
      apiFetch<{ wallet: { balance: number } }>('/api/wallet')
        .then((d) => setWalletBalance(d.wallet.balance))
        .catch((err) => setError(err.message || 'Could not load wallet balance.'));
    } else {
      setWalletBalance(null);
    }

    if (user.role === 'farmer') {
      apiFetch<{ account: { points_balance: number } }>('/api/rewards')
        .then((d) => setPointsBalance(d.account?.points_balance ?? 0))
        .catch(() => {});
    }
  }, [user, apiFetch]);

  useEffect(() => {
    setPaymentMethod(user?.role === 'buyer' ? 'Prepaid Wallet' : 'Simulated UPI / COD');
  }, [user?.role]);

  const addToCart = (product: EquipmentProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { product, qty: 1 }];
    });
  };

  const updateQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.product.id === id ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  const cartSubtotal = cart.reduce(
    (sum, c) =>
      sum + Number((c.product.price * (1 - c.product.discount_percent / 100)).toFixed(2)) * c.qty,
    0
  );
  const maxRedeemableInCart = cart.reduce((sum, c) => sum + c.product.max_points_redeemable * c.qty, 0);
  const actualPointsCap = user?.role === 'farmer' ? Math.min(pointsBalance, maxRedeemableInCart) : 0;
  const effectivePoints = Math.min(pointsToUse, actualPointsCap);
  const finalTotal = Math.max(0, cartSubtotal - effectivePoints * 2);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in first to complete an equipment order.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        order: EquipmentOrder;
        walletBalance: number | null;
      }>('/api/equipment/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ equipmentId: c.product.id, quantity: c.qty })),
          pointsToRedeem: effectivePoints,
          paymentMethod,
          deliveryAddress,
        }),
      });
      setFeedback(
        user.role === 'buyer'
          ? `Order ${res.order.order_number} confirmed. ₹${res.order.final_paid.toLocaleString('en-IN')} deducted from your wallet. Balance: ₹${res.walletBalance?.toLocaleString('en-IN')}.`
          : `Order ${res.order.order_number} confirmed! Total paid (Simulated): ₹${res.order.final_paid.toLocaleString('en-IN')}`
      );
      if (res.walletBalance !== null) setWalletBalance(res.walletBalance);
      setCart([]);
      setPointsToUse(0);
      const ordData = await apiFetch<{ orders: EquipmentOrder[] }>('/api/equipment/orders/my');
      setOrders(ordData.orders || []);
      if (user.role === 'farmer') {
        const rew = await apiFetch<{ account: { points_balance: number } }>('/api/rewards');
        setPointsBalance(rew.account?.points_balance ?? 0);
      }
      await loadStore();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (order: EquipmentOrder) => {
    if (
      !window.confirm(
        `Cancel order ${order.order_number}?${order.payment_method === 'Prepaid Wallet' ? ` ₹${order.final_paid.toLocaleString('en-IN')} will be refunded to your wallet.` : ''}`
      )
    ) {
      return;
    }

    setCancellingOrderId(order.id);
    setError(null);
    setFeedback(null);
    try {
      const result = await apiFetch<{ walletBalance: number | null; message: string }>(
        `/api/equipment/orders/${order.id}/cancel`,
        { method: 'POST' }
      );
      setOrders((current) =>
        current.map((item) =>
          item.id === order.id
            ? {
                ...item,
                order_status: 'cancelled',
                payment_status:
                  order.payment_method === 'Prepaid Wallet'
                    ? 'Refunded to wallet'
                    : order.points_used > 0
                      ? 'Points restored'
                      : item.payment_status,
              }
            : item
        )
      );
      if (result.walletBalance !== null) setWalletBalance(result.walletBalance);
      setFeedback(result.message);
      if (user?.role === 'farmer') {
        const rewards = await apiFetch<{ account: { points_balance: number } }>('/api/rewards');
        setPointsBalance(rewards.account?.points_balance ?? 0);
      }
      await loadStore();
    } catch (err: any) {
      setError(err.message || 'Could not cancel this order.');
    } finally {
      setCancellingOrderId(null);
    }
  };

  const comparedItems = items.filter((i) => compareIds.includes(i.id));

  return (
    <AppLayout title={t('equipmentTitle')}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2">
            All sponsored discounts and payment checkouts in this store are clearly labeled <strong>simulated demonstration offers</strong>.
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              onClick={() => setActiveTab('catalog')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                activeTab === 'catalog' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              Equipment Catalog
            </button>
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                activeTab === 'orders' ? 'bg-emerald-700 text-white' : 'text-slate-600'
              }`}
            >
              My Orders ({orders.length})
            </button>
          </div>
        </div>

        {feedback && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">{error}</div>}

        {activeTab === 'orders' ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">Equipment Order Tracking & History</h3>
            {orders.length === 0 ? (
              <p className="text-sm text-slate-500">No equipment orders placed yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => {
                  return (
                    <div key={ord.id} className="p-4 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Order {ord.order_number} · {ord.order_status.toUpperCase()}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {ord.items.map((item) => `${item.name} (x${item.qty})`).join(', ')}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Delivery: {ord.delivery_address} · Points Used: {ord.points_used}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                          ₹{ord.final_paid.toLocaleString('en-IN')}
                        </p>
                        <p className="text-xs text-slate-500">
                          {ord.payment_method} · {ord.payment_status}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(ord)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View Receipt
                        </button>
                        {ord.order_status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(ord)}
                            disabled={cancellingOrderId === ord.id}
                            className="mt-2 ml-2 inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" />
                            {cancellingOrderId === ord.id ? 'Cancelling...' : 'Cancel order'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 ${
                    category === cat
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {comparedItems.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Scale className="w-4 h-4 text-emerald-700" />
                    <span>Side-by-Side Equipment Comparison ({comparedItems.length}/3)</span>
                  </div>
                  <button onClick={() => setCompareIds([])} className="text-xs text-slate-500 hover:text-slate-900">
                    Clear comparison
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {comparedItems.map((ci) => {
                    const specs = JSON.parse(ci.specs_json || '{}');
                    return (
                      <div key={ci.id} className="p-3.5 border border-slate-200 rounded-lg text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{ci.name}</span>
                          <button onClick={() => toggleCompare(ci.id)}>
                            <X className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        </div>
                        <p className="font-mono font-bold text-emerald-700">
                          ₹{Math.round(ci.price * (1 - ci.discount_percent / 100)).toLocaleString('en-IN')} ({ci.discount_percent}% off)
                        </p>
                        {Object.entries(specs).map(([k, v]) => (
                          <p key={k} className="text-slate-600">
                            <span className="font-medium text-slate-800">{k}:</span> {String(v)}
                          </p>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                {items.map((eq) => {
                  const discounted = Math.round(eq.price * (1 - eq.discount_percent / 100));
                  const isCompared = compareIds.includes(eq.id);
                  return (
                    <div
                      key={eq.id}
                      className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-emerald-700 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                    >
                      <div>
                        <CropVisual imageUrl={eq.image_url} title={eq.name} category={eq.category} className="h-44 w-full" />
                        <div className="p-4">
                          <div className="text-[11px] text-slate-500">
                            {eq.category} · {eq.brand} · Stock: {eq.stock}
                          </div>
                          <h3 className="mt-1 font-display text-base font-bold text-slate-900">{eq.name}</h3>
                          <p className="mt-1 text-xs text-slate-600 line-clamp-2">{eq.description}</p>
                          {eq.sponsored_offer_text && (
                            <p className="mt-2 text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded">
                              {eq.sponsored_offer_text}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                              ₹{discounted.toLocaleString('en-IN')}
                            </span>
                            {eq.discount_percent > 0 && (
                              <span className="ml-2 font-mono text-xs text-slate-400 line-through">
                                ₹{eq.price.toLocaleString('en-IN')}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">Up to {eq.max_points_redeemable} pts</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => addToCart(eq)}
                            className="flex-1 py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors"
                          >
                            Add to Cart
                          </button>
                          <button
                            onClick={() => toggleCompare(eq.id)}
                            className={`px-3 py-2 text-xs font-semibold border rounded-lg transition-colors ${
                              isCompared
                                ? 'border-emerald-700 text-emerald-800 bg-emerald-50'
                                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {isCompared ? 'Compared' : 'Compare'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 sticky top-20 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-emerald-700" />
                    <h3 className="font-display text-base font-bold text-slate-900">Equipment Cart</h3>
                  </div>
                  <span className="text-xs font-mono text-slate-500">{cart.reduce((s, c) => s + c.qty, 0)} items</span>
                </div>

                {cart.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Add tools, seeds, irrigation, or machinery to checkout.
                  </div>
                ) : (
                  <form onSubmit={handleCheckout} className="space-y-4">
                    <div className="space-y-2.5 max-h-56 overflow-y-auto">
                      {cart.map((c) => {
                        const unit = Math.round(c.product.price * (1 - c.product.discount_percent / 100));
                        return (
                          <div key={c.product.id} className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-slate-100">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">{c.product.name}</p>
                              <p className="font-mono text-slate-500">₹{unit.toLocaleString('en-IN')} each</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button type="button" onClick={() => updateQty(c.product.id, -1)} className="p-1 bg-slate-100 rounded">
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-mono w-5 text-center">{c.qty}</span>
                              <button type="button" onClick={() => updateQty(c.product.id, 1)} className="p-1 bg-slate-100 rounded">
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {user?.role === 'farmer' && actualPointsCap > 0 && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-emerald-900">Redeem Loyalty Points</span>
                          <span className="font-mono text-emerald-800">{effectivePoints} / {actualPointsCap} pts</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={actualPointsCap}
                          step={10}
                          value={effectivePoints}
                          onChange={(e) => setPointsToUse(Number(e.target.value))}
                          className="w-full accent-emerald-700"
                        />
                        <p className="text-[11px] text-emerald-800">Saves ₹{(effectivePoints * 2).toLocaleString('en-IN')}</p>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Address</label>
                      <input
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>

                    {user?.role === 'buyer' ? (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                        <p className="font-semibold">Payment: Prepaid Wallet</p>
                        <p className="mt-1">
                          Available balance: {walletBalance === null ? 'Loading...' : `₹${walletBalance.toLocaleString('en-IN')}`}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Simulated Payment Mode</label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          <option>Simulated UPI / COD</option>
                          <option>Simulated FPO Credit Settlement</option>
                        </select>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-bold text-slate-900">
                      <span>Total Payable</span>
                      <span className="font-mono text-lg text-emerald-700 tabular-nums">
                        ₹{finalTotal.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                    >
                      {submitting ? 'Placing Order...' : user?.role === 'buyer' ? 'Place Wallet Order' : 'Place Simulated Order'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      {selectedOrder && (
        <EquipmentOrderReceipt order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}
    </AppLayout>
  );
}
