import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Gavel, Phone, Map as MapIcon, List } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { CropVisual } from '../components/CropVisual';
import { MandiMap } from '../components/MandiMap';
import { useAuth } from '../context/AuthContext';
import type { Product } from '../types';

const CROP_FILTERS = ['All', 'Tomato', 'Rice', 'Onion', 'Potato', 'Maize', 'Wheat', 'Cotton', 'Sugarcane', 'Chilli', 'Other'];
const DISTRICTS = ['All', 'Shivamogga', 'Davangere', 'Belagavi', 'Hassan', 'Mandya', 'Haveri', 'Tumakuru'];
const QUALITIES = ['All', 'Grade A', 'Grade B', 'Organic Premium', 'Export Quality'];

export function MarketplacePage() {
  const { t } = useAuth();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [districtFilter, setDistrictFilter] = useState('All');
  const [qualityFilter, setQualityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'open' | 'sold'>('open');
  const [maxPrice, setMaxPrice] = useState('');
  const [minQty, setMinQty] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (cropFilter !== 'All') params.set('crop', cropFilter);
      if (districtFilter !== 'All') params.set('district', districtFilter);
      if (qualityFilter !== 'All') params.set('quality', qualityFilter);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (minQty) params.set('minQty', minQty);

      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, cropFilter, districtFilter, qualityFilter, statusFilter, maxPrice, minQty]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  return (
    <AppLayout title={t('marketplaceTitle')}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-600">{t('marketplaceSubtitle')}</p>
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg w-fit shrink-0">
            <button
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'grid' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Catalog Grid</span>
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewMode === 'map' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>OpenStreetMap View</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CROP_FILTERS.map((crop) => (
            <button
              key={crop}
              onClick={() => setCropFilter(crop)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                cropFilter === crop
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {crop}
            </button>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <select
            aria-label="District Filter"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Districts' : d}
              </option>
            ))}
          </select>

          <select
            aria-label="Quality Filter"
            value={qualityFilter}
            onChange={(e) => setQualityFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
          >
            {QUALITIES.map((q) => (
              <option key={q} value={q}>
                {q === 'All' ? 'All Grades' : q}
              </option>
            ))}
          </select>

          <input
            type="number"
            value={minQty}
            onChange={(e) => setMinQty(e.target.value)}
            placeholder="Min Qty (kg)"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />

          <div className="flex items-center gap-2">
            <input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max ₹/kg"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <select
              aria-label="Status Filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-2.5 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
            >
              <option value="open">Open</option>
              <option value="sold">Sold</option>
              <option value="All">All</option>
            </select>
          </div>
        </div>

        {viewMode === 'map' && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Green circles: Farm Produce Lots · Charcoal circles: Regional APMC Yards</span>
              <span className="font-mono tabular-nums">{products.length} listings shown</span>
            </div>
            <MandiMap
              products={products}
              onSelectProduct={(pid) => navigate(`/bidding/${pid}`)}
              heightClass="h-[440px]"
            />
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-84 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-slate-900">No agricultural lots match your filters.</p>
            <p className="text-sm text-slate-500 mt-1">Try clearing the district, grade, or max price filters.</p>
            <button
              onClick={() => {
                setSearch('');
                setCropFilter('All');
                setDistrictFilter('All');
                setQualityFilter('All');
                setMaxPrice('');
                setMinQty('');
                setStatusFilter('open');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((p) => (
              <div
                key={p.id}
                onClick={() => navigate(`/bidding/${p.id}`)}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-emerald-700 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-pointer"
              >
                <div>
                  <CropVisual imageUrl={p.primary_image} title={p.crop_name} category={p.category} className="h-48 w-full" />
                  <div className="p-5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {p.category} · {p.quality_grade}
                      </span>
                      <span
                        className={`font-semibold ${
                          p.status === 'open' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {p.status === 'open' ? 'Open Auction' : 'Sold / Closed'}
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                      {p.crop_name} — {p.variety}
                    </h3>

                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{p.location} ({p.district})</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {p.farmer_name} · {p.farmer_mobile}
                        </span>
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                      <div>
                        <p className="text-slate-500">Quantity</p>
                        <p className="font-mono font-semibold text-slate-900 tabular-nums">
                          {p.quantity_kg.toLocaleString('en-IN')} kg
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Expected</p>
                        <p className="font-mono font-semibold text-slate-900 tabular-nums">
                          ₹{p.expected_price_per_kg}/kg
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Highest Bid</p>
                        <p className="font-mono font-bold text-emerald-700 tabular-nums">
                          {p.current_highest_bid > 0 ? `₹${p.current_highest_bid}/kg` : `Min ₹${p.min_price_per_kg}`}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/bidding/${p.id}`);
                    }}
                    className="w-full py-2.5 px-4 bg-emerald-700 group-hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    <span>
                      {p.status === 'open'
                        ? `Open Live Bidding (${p.bid_count || 0} bids)`
                        : 'View Settled Auction & Receipt'}
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
