import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Gavel,
  Download,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { downloadTransactionReceiptPdf } from '../utils/pdfReceipt';
import type { Product, Bid, TransactionRecord } from '../types';

export function FarmerDashboard() {
  const { user, apiFetch, t } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [data, setData] = useState<{
    stats: any;
    listings: Product[];
    activeBids: Bid[];
    transactions: TransactionRecord[];
    notifications: Array<{ id: number; title: string; message: string; created_at: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<Product | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Listing form fields
  const [cropName, setCropName] = useState('Tomato');
  const [category, setCategory] = useState('Vegetables');
  const [variety, setVariety] = useState('Hybrid Nati');
  const [quantityKg, setQuantityKg] = useState('500');
  const [qualityGrade, setQualityGrade] = useState('Grade A');
  const [harvestDate, setHarvestDate] = useState('2026-11-29');
  const [location, setLocation] = useState(user?.location || 'Holehonnur, Shivamogga');
  const [district, setDistrict] = useState(user?.district || 'Shivamogga');
  const [expectedPrice, setExpectedPrice] = useState('34');
  const [minPrice, setMinPrice] = useState('28');
  const [description, setDescription] = useState('Freshly harvested morning lot packed in clean 25kg crates.');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch('/api/farmer/dashboard');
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
    loadDashboard();
  }, [user, navigate, loadDashboard]);

  useEffect(() => {
    if (!socket) return;
    const handler = () => loadDashboard();
    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [socket, loadDashboard]);

  const openCreateModal = () => {
    setEditingListing(null);
    setCropName('Tomato');
    setCategory('Vegetables');
    setVariety('Hybrid Nati');
    setQuantityKg('500');
    setQualityGrade('Grade A');
    setHarvestDate(new Date().toISOString().slice(0, 10));
    setLocation(user?.location || 'Holehonnur, Shivamogga');
    setDistrict(user?.district || 'Shivamogga');
    setExpectedPrice('34');
    setMinPrice('28');
    setDescription('Freshly harvested morning lot packed in clean 25kg crates.');
    setImageUrl('');
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingListing(p);
    setCropName(p.crop_name);
    setCategory(p.category);
    setVariety(p.variety);
    setQuantityKg(String(p.quantity_kg));
    setQualityGrade(p.quality_grade);
    setHarvestDate(p.harvest_date);
    setLocation(p.location);
    setDistrict(p.district);
    setExpectedPrice(String(p.expected_price_per_kg));
    setMinPrice(String(p.min_price_per_kg));
    setDescription(p.description);
    setImageUrl(p.primary_image || '');
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await apiFetch<{ imageUrl: string }>('/api/upload-image', {
        method: 'POST',
        body: formData,
      });
      setImageUrl(res.imageUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      if (editingListing) {
        await apiFetch(`/api/products/${editingListing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            quantity_kg: Number(quantityKg),
            quality_grade: qualityGrade,
            harvest_date: harvestDate,
            location,
            expected_price_per_kg: Number(expectedPrice),
            min_price_per_kg: Number(minPrice),
            description,
          }),
        });
        setFeedback('Crop listing updated.');
      } else {
        const res = await apiFetch('/api/products', {
          method: 'POST',
          body: JSON.stringify({
            crop_name: cropName,
            category,
            variety,
            quantity_kg: Number(quantityKg),
            quality_grade: qualityGrade,
            harvest_date: harvestDate,
            location,
            district,
            expected_price_per_kg: Number(expectedPrice),
            min_price_per_kg: Number(minPrice),
            description,
            image_url: imageUrl,
          }),
        });
        setFeedback(
          res.rewardResult?.awarded
            ? `Crop listed! Earned +${res.rewardResult.points} loyalty reward points.`
            : 'Crop listed successfully!'
        );
      }
      setModalOpen(false);
      await loadDashboard();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteListing = async (id: number) => {
    try {
      await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
      setFeedback('Listing deleted.');
      await loadDashboard();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAcceptBid = async (bidId: number) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/bids/${bidId}/accept`, { method: 'POST' });
      setFeedback(res.message);
      await loadDashboard();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <AppLayout title={t('farmerDashboardTitle')}>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </AppLayout>
    );
  }

  const stats = data?.stats || {};

  return (
    <AppLayout title={t('farmerDashboardTitle')}>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Welcome, {user?.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {user?.location} · {t('freeForFarmers')}
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addListing')}</span>
          </button>
        </div>

        {feedback && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}
        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm font-medium text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 6-KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Listed', val: stats.totalListings ?? 0 },
            { label: 'Active Bids', val: stats.activeBidsCount ?? 0 },
            { label: 'Highest Bid', val: `₹${stats.highestReceivedBid ?? 0}/kg` },
            { label: 'Completed Sales', val: stats.completedTransactions ?? 0 },
            { label: 'Reward Points', val: `${stats.totalRewardPoints ?? 0} pts` },
            { label: 'Est. Earnings', val: `₹${(stats.estimatedEarnings ?? 0).toLocaleString('en-IN')}` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">{k.val}</p>
            </div>
          ))}
        </div>

        {/* Incoming Competitive Bids */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-bold text-slate-900">Incoming Active Bids</h3>
            <span className="text-xs text-slate-500">Accepting closes the lot and settles immediately</span>
          </div>

          {!data?.activeBids?.length ? (
            <p className="text-sm text-slate-500 py-4">No active incoming bids at the moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="pb-2 font-medium">Crop Lot</th>
                    <th className="pb-2 font-medium">Buyer</th>
                    <th className="pb-2 font-medium text-right">Bid Rate</th>
                    <th className="pb-2 font-medium text-right">Total Value</th>
                    <th className="pb-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.activeBids.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 font-medium text-slate-900">
                        {b.crop_name} ({b.listing_qty} kg)
                      </td>
                      <td className="py-3 text-slate-600">{b.company_name || b.buyer_name}</td>
                      <td className="py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        ₹{b.amount_per_kg}/kg
                      </td>
                      <td className="py-3 text-right font-mono text-slate-900 tabular-nums">
                        ₹{b.total_amount.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => navigate(`/bidding/${b.product_id}`)}
                            className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md hover:bg-slate-100"
                          >
                            Inspect
                          </button>
                          <button
                            onClick={() => handleAcceptBid(b.id)}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-md"
                          >
                            Accept Bid
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* My Crop Listings */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-lg font-bold text-slate-900 mb-4">My Crop Listings</h3>
          {!data?.listings?.length ? (
            <p className="text-sm text-slate-500">You have not listed any crops yet. Click "{t('addListing')}" to start.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="pb-2 font-medium">Crop & Variety</th>
                    <th className="pb-2 font-medium text-right">Quantity</th>
                    <th className="pb-2 font-medium text-right">Min / Expected</th>
                    <th className="pb-2 font-medium text-right">Highest Bid</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.listings.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <p className="font-semibold text-slate-900">
                          {p.crop_name} — {p.variety}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.quality_grade} · Harvest {p.harvest_date}
                        </p>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">{p.quantity_kg} kg</td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-600">
                        ₹{p.min_price_per_kg} / ₹{p.expected_price_per_kg}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {p.current_highest_bid > 0 ? `₹${p.current_highest_bid}/kg` : '—'}
                      </td>
                      <td className="py-3 text-xs font-semibold uppercase">
                        <span className={p.status === 'open' ? 'text-emerald-700' : 'text-slate-500'}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => navigate(`/bidding/${p.id}`)}
                            className="p-1.5 text-slate-600 hover:text-emerald-700"
                            title="Open Live Bidding"
                          >
                            <Gavel className="w-4 h-4" />
                          </button>
                          {p.status !== 'sold' && (
                            <>
                              <button
                                onClick={() => openEditModal(p)}
                                className="p-1.5 text-slate-600 hover:text-slate-900"
                                title="Edit Listing"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteListing(p.id)}
                                className="p-1.5 text-slate-500 hover:text-red-600"
                                title="Delete Listing"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Completed Transactions & Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-3">Completed Transactions</h3>
            {!data?.transactions?.length ? (
              <p className="text-sm text-slate-500">No completed sales yet.</p>
            ) : (
              <div className="space-y-3">
                {data.transactions.map((tx) => (
                  <div key={tx.id} className="p-3.5 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {tx.crop_name} ({tx.quantity_kg} kg) · {tx.receipt_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        Buyer: {tx.company_name || tx.buyer_name} · ₹{tx.final_price_per_kg}/kg
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                        ₹{tx.total_amount.toLocaleString('en-IN')}
                      </span>
                      <button
                        onClick={() => downloadTransactionReceiptPdf(tx)}
                        className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50"
                        title="Download PDF Receipt"
                      >
                        <Download className="w-4 h-4 text-slate-700" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-lg font-bold text-slate-900 mb-3">Recent Activity</h3>
            {!data?.notifications?.length ? (
              <p className="text-sm text-slate-500">No recent alerts.</p>
            ) : (
              <div className="space-y-3">
                {data.notifications.slice(0, 6).map((n) => (
                  <div key={n.id} className="pb-2.5 border-b border-slate-100 last:border-none">
                    <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Listing Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl font-bold text-slate-900">
                {editingListing ? `Edit ${editingListing.crop_name} Listing` : 'List New Agricultural Produce'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:text-slate-900">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveListing} className="space-y-4">
              {!editingListing && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Crop</label>
                    <select
                      value={cropName}
                      onChange={(e) => setCropName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {['Tomato', 'Rice', 'Wheat', 'Onion', 'Cotton', 'Sugarcane', 'Maize', 'Potato', 'Chilli', 'Other'].map(
                        (c) => (
                          <option key={c}>{c}</option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option>Vegetables</option>
                      <option>Grains</option>
                      <option>Spices</option>
                      <option>Cash Crops</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Variety</label>
                    <input
                      type="text"
                      required
                      value={variety}
                      onChange={(e) => setVariety(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity (kg)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quality Grade</label>
                  <select
                    value={qualityGrade}
                    onChange={(e) => setQualityGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option>Grade A</option>
                    <option>Grade B</option>
                    <option>Organic Premium</option>
                    <option>Export Quality</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Harvest Date</label>
                  <input
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => setHarvestDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Acceptable (₹/kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Price (₹/kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={expectedPrice}
                    onChange={(e) => setExpectedPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Location</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {!editingListing && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Upload Crop Image (Optional, JPEG/PNG/WebP max 5MB)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium cursor-pointer hover:bg-slate-50">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? 'Uploading...' : 'Choose Image'}</span>
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                    {imageUrl && <span className="text-xs text-emerald-700 truncate">{imageUrl}</span>}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Produce Notes</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                >
                  {editingListing ? 'Save Changes' : 'Publish Crop Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
