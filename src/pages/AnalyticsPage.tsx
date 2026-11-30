import React, { useEffect, useState, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { BrainCircuit, MapPin, AlertCircle } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';

const CROPS = ['Tomato', 'Rice', 'Onion', 'Potato', 'Maize', 'Wheat', 'Cotton', 'Sugarcane', 'Chilli'];
const MARKETS = [
  'Shivamogga APMC',
  'Davangere APMC',
  'Bengaluru Yeshwanthpur APMC',
  'Hubballi APMC',
  'Mysuru Bandipalya APMC',
  'Hassan APMC',
  'Belagavi APMC',
];

export function AnalyticsPage() {
  const { t } = useAuth();
  const [selectedCrop, setSelectedCrop] = useState('Tomato');
  const [overview, setOverview] = useState<any>(null);

  // ML Predictor inputs
  const [predMarket, setPredMarket] = useState('Bengaluru Yeshwanthpur APMC');
  const [predMonth, setPredMonth] = useState('12');
  const [predSeason, setPredSeason] = useState('Rabi');
  const [predDemand, setPredDemand] = useState('86');
  const [prediction, setPrediction] = useState<any>(null);

  const loadAnalytics = useCallback(async () => {
    const res = await fetch(`/api/analytics/overview?crop=${encodeURIComponent(selectedCrop)}`);
    const data = await res.json();
    setOverview(data);
  }, [selectedCrop]);

  const runPrediction = useCallback(async () => {
    const res = await fetch('/api/analytics/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        crop: selectedCrop,
        market: predMarket,
        month: Number(predMonth),
        season: predSeason,
        demandIndex: Number(predDemand),
      }),
    });
    const data = await res.json();
    setPrediction(data.prediction);
  }, [selectedCrop, predMarket, predMonth, predSeason, predDemand]);

  useEffect(() => {
    loadAnalytics();
    runPrediction();
  }, [loadAnalytics, runPrediction]);

  return (
    <AppLayout title={t('analyticsTitle')}>
      <div className="space-y-6">
        {/* Disclaimer */}
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            <strong>Demonstration Analytics Notice:</strong> Historical charts and Random Forest regression forecasts below are trained on simulated regional APMC demonstration data. They illustrate analytical decision support and must not be treated as guaranteed future commodity prices.
          </span>
        </div>

        {/* Crop Segmented Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CROPS.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCrop(c)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                selectedCrop === c
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* ML Random Forest Predictor Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <BrainCircuit className="w-4 h-4" />
                <span>Random Forest Regression Price Predictor</span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                Predict {selectedCrop} Price & Evaluate Model Fit
              </h2>
            </div>

            {prediction?.modelMetrics && (
              <div className="flex items-center gap-4 text-xs font-mono text-slate-600">
                <span>R²: <strong className="text-slate-900">{prediction.modelMetrics.r2Score}</strong></span>
                <span>MAE: <strong className="text-slate-900">₹{prediction.modelMetrics.mae}/kg</strong></span>
                <span>Samples: <strong className="text-slate-900">{prediction.modelMetrics.trainingSamples}</strong></span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runPrediction();
              }}
              className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Market</label>
                <select
                  value={predMarket}
                  onChange={(e) => setPredMarket(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {MARKETS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Season</label>
                <select
                  value={predSeason}
                  onChange={(e) => setPredSeason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option>Kharif</option>
                  <option>Rabi</option>
                  <option>Zaid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Month (1–12)</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={predMonth}
                  onChange={(e) => setPredMonth(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Demand Index (20–100)</label>
                <input
                  type="number"
                  min="20"
                  max="100"
                  value={predDemand}
                  onChange={(e) => setPredDemand(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                >
                  Run Random Forest Forecast
                </button>
              </div>
            </form>

            {prediction && (
              <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <p className="text-xs text-slate-500">ML Predicted Modal Price</p>
                    <p className="font-mono text-3xl font-bold text-emerald-700 tabular-nums">
                      ₹{prediction.predictedPricePerKg}/kg
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Historical DB Avg</p>
                    <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      ₹{prediction.historicalAvgPrice}/kg
                    </p>
                  </div>
                </div>
                <p className="text-xs font-mono text-slate-600">
                  Confidence Interval: ₹{prediction.confidenceLower} – ₹{prediction.confidenceUpper} / kg
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">{prediction.limitations}</p>
              </div>
            )}
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Historical Trend */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-base font-bold text-slate-900 mb-1">
              {selectedCrop} Historical 6-Month Price Trend (₹/kg)
            </h3>
            <p className="text-xs text-slate-500 mb-4">Observed min, modal, and max range across Karnataka mandis</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overview?.historicalTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip />
                  <Line type="monotone" dataKey="max_price" stroke="#94A3B8" strokeDasharray="4 4" name="Max ₹/kg" />
                  <Line type="monotone" dataKey="avg_modal_price" stroke="#15803d" strokeWidth={2.5} name="Modal ₹/kg" />
                  <Line type="monotone" dataKey="min_price" stroke="#CBD5E1" strokeDasharray="4 4" name="Min ₹/kg" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Market-wise Price Comparison */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="font-display text-base font-bold text-slate-900 mb-1">
              Market-Wise Price Comparison ({selectedCrop})
            </h3>
            <p className="text-xs text-slate-500 mb-4">Average modal price per kg across 7 regional APMCs</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview?.marketComparison || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="district" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip />
                  <Bar dataKey="avg_price" fill="#15803d" radius={[4, 4, 0, 0]} name="Avg ₹/kg" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Location-Based Net Revenue Recommendations */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <h3 className="font-display text-lg font-bold text-slate-900">
              Location-Based Selling Recommendations (500 kg {selectedCrop} from Shivamogga)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">Market Yard</th>
                  <th className="pb-2 font-medium text-right">Distance</th>
                  <th className="pb-2 font-medium text-right">Observed Rate</th>
                  <th className="pb-2 font-medium text-right">ML Forecast</th>
                  <th className="pb-2 font-medium text-right">Est. Transport</th>
                  <th className="pb-2 font-medium text-right">Net Est. Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.recommendedMarkets || []).map((m: any, idx: number) => (
                  <tr key={m.marketName} className={idx === 0 ? 'bg-emerald-50/40' : ''}>
                    <td className="py-3 font-semibold text-slate-900">
                      {m.marketName} {idx === 0 && <span className="text-xs font-medium text-emerald-700 ml-1">(Best Net Return)</span>}
                    </td>
                    <td className="py-3 text-right font-mono text-xs tabular-nums">{m.distanceKm} km</td>
                    <td className="py-3 text-right font-mono tabular-nums">₹{m.latestObservedPrice}/kg</td>
                    <td className="py-3 text-right font-mono text-emerald-700 tabular-nums">₹{m.predictedPricePerKg}/kg</td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      -₹{m.estimatedTransportCost.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      ₹{m.netEstimatedRevenue.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
