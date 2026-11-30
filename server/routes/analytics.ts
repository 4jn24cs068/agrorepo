import { Router } from 'express';
import { getDb } from '../db.ts';
import { marketModel } from '../ml/pricePredictor.ts';

const router = Router();

// Market intelligence overview: crop comparison, market comparison, historical series, demand trends
router.get('/analytics/overview', (req, res) => {
  const db = getDb();
  const crop = String(req.query.crop || 'Tomato');

  const cropComparison = db
    .prepare(
      `SELECT crop_name,
              ROUND(AVG(modal_price_per_kg), 2) as avg_price,
              ROUND(MIN(min_price_per_kg), 2) as min_price,
              ROUND(MAX(max_price_per_kg), 2) as max_price,
              ROUND(AVG(demand_index), 1) as avg_demand
       FROM market_prices
       GROUP BY crop_name
       ORDER BY avg_demand DESC`
    )
    .all();

  const marketComparison = db
    .prepare(
      `SELECT market_name, district,
              ROUND(AVG(modal_price_per_kg), 2) as avg_price,
              ROUND(MAX(modal_price_per_kg), 2) as peak_price,
              ROUND(AVG(demand_index), 1) as demand_index
       FROM market_prices
       WHERE crop_name = ?
       GROUP BY market_name, district
       ORDER BY avg_price DESC`
    )
    .all(crop);

  const historicalTrend = db
    .prepare(
      `SELECT date,
              ROUND(AVG(modal_price_per_kg), 2) as avg_modal_price,
              ROUND(MIN(min_price_per_kg), 2) as min_price,
              ROUND(MAX(max_price_per_kg), 2) as max_price,
              ROUND(AVG(demand_index), 1) as demand_index
       FROM market_prices
       WHERE crop_name = ?
       GROUP BY date
       ORDER BY date ASC`
    )
    .all(crop);

  const recommendedMarkets = marketModel.recommendBestMarkets(db, crop, 13.9299, 75.5681, 500);

  res.json({
    selectedCrop: crop,
    cropComparison,
    marketComparison,
    historicalTrend,
    recommendedMarkets,
    isSimulatedDemonstrationData: true,
  });
});

// ML Random Forest Price Prediction endpoint
router.post('/analytics/predict', (req, res) => {
  const db = getDb();
  const {
    crop = 'Tomato',
    market = 'Shivamogga APMC',
    month = 12,
    season = 'Rabi',
    demandIndex = 85,
  } = req.body || {};

  const m = Math.min(12, Math.max(1, Number(month) || 12));
  const d = Math.min(100, Math.max(20, Number(demandIndex) || 85));

  const prediction = marketModel.predict(db, String(crop), String(market), m, String(season), d);
  res.json({ prediction });
});

// Location-based market recommendation
router.get('/analytics/recommend-markets', (req, res) => {
  const db = getDb();
  const crop = String(req.query.crop || 'Tomato');
  const lat = Number(req.query.lat) || 13.9299;
  const lng = Number(req.query.lng) || 75.5681;
  const quantityKg = Number(req.query.quantityKg) || 500;

  const markets = marketModel.recommendBestMarkets(db, crop, lat, lng, quantityKg);
  res.json({ crop, quantityKg, markets });
});

export default router;
