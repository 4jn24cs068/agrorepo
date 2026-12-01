import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { getDb } from '../db.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { awardFarmerPoints } from '../services/rewards.ts';

const router = Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    const safeName = `crop_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${allowedExt}`;
    const resolved = path.resolve(UPLOADS_DIR, safeName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      cb(new Error('Invalid upload destination path'), '');
      return;
    }
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images up to 5MB are allowed.'));
    }
  },
});

// Upload crop image (Farmer only)
router.post('/upload-image', authenticate, requireRole('farmer', 'admin'), upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No valid image file uploaded.' });
    return;
  }
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

// List/search marketplace products with comprehensive filters
router.get('/products', (req, res) => {
  const db = getDb();
  const {
    search = '',
    category = '',
    crop = '',
    district = '',
    quality = '',
    status = '',
    minPrice,
    maxPrice,
    minQty,
    farmerId,
  } = req.query as Record<string, string>;

  const conditions: string[] = [];
  const params: any[] = [];

  if (search) {
    conditions.push(`(p.crop_name LIKE ? OR p.variety LIKE ? OR p.location LIKE ? OR p.district LIKE ? OR u.name LIKE ?)`);
    const like = `%${search.trim()}%`;
    params.push(like, like, like, like, like);
  }
  if (category && category !== 'All') {
    conditions.push(`p.category = ?`);
    params.push(category);
  }
  if (crop && crop !== 'All') {
    conditions.push(`p.crop_name = ?`);
    params.push(crop);
  }
  if (district && district !== 'All') {
    conditions.push(`p.district = ?`);
    params.push(district);
  }
  if (quality && quality !== 'All') {
    conditions.push(`p.quality_grade = ?`);
    params.push(quality);
  }
  if (status && status !== 'All') {
    conditions.push(`p.status = ?`);
    params.push(status);
  }
  if (minPrice && !Number.isNaN(Number(minPrice))) {
    conditions.push(`p.expected_price_per_kg >= ?`);
    params.push(Number(minPrice));
  }
  if (maxPrice && !Number.isNaN(Number(maxPrice))) {
    conditions.push(`p.expected_price_per_kg <= ?`);
    params.push(Number(maxPrice));
  }
  if (minQty && !Number.isNaN(Number(minQty))) {
    conditions.push(`p.quantity_kg >= ?`);
    params.push(Number(minQty));
  }
  if (farmerId && !Number.isNaN(Number(farmerId))) {
    conditions.push(`p.farmer_id = ?`);
    params.push(Number(farmerId));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(
      `SELECT p.*,
              u.name as farmer_name,
              u.mobile as farmer_mobile,
              u.is_verified as farmer_verified,
              fp.fpo_member,
              (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC, id ASC LIMIT 1) as primary_image,
              (SELECT COUNT(*) FROM bids WHERE product_id = p.id) as bid_count
       FROM products p
       JOIN users u ON p.farmer_id = u.id
       LEFT JOIN farmer_profiles fp ON u.id = fp.user_id
       ${whereClause}
       ORDER BY CASE WHEN p.status = 'open' THEN 0 ELSE 1 END, p.created_at DESC`
    )
    .all(...params);

  res.json({ products: rows });
});

// Get single product with images, farmer profile, and bid history
router.get('/products/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const product = db
    .prepare(
      `SELECT p.*,
              u.name as farmer_name,
              u.mobile as farmer_mobile,
              CASE WHEN u.email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE u.email END as farmer_email,
              u.is_verified as farmer_verified,
              u.preferred_language as farmer_language,
              fp.farm_size_acres,
              fp.soil_type,
              fp.irrigation_type,
              fp.fpo_member
       FROM products p
       JOIN users u ON p.farmer_id = u.id
       LEFT JOIN farmer_profiles fp ON u.id = fp.user_id
       WHERE p.id = ?`
    )
    .get(id);

  if (!product) {
    res.status(404).json({ error: 'Product listing not found.' });
    return;
  }

  const images = db.prepare('SELECT * FROM product_images WHERE product_id = ? ORDER BY is_primary DESC').all(id);
  const bids = db
    .prepare(
      `SELECT b.*, u.name as buyer_name, u.district as buyer_district, u.is_verified as buyer_verified,
              bp.company_name, bp.business_type
       FROM bids b
       JOIN users u ON b.buyer_id = u.id
       LEFT JOIN buyer_profiles bp ON u.id = bp.user_id
       WHERE b.product_id = ?
       ORDER BY b.amount_per_kg DESC, b.created_at DESC`
    )
    .all(id);

  const transaction = db
    .prepare('SELECT * FROM transactions WHERE product_id = ?')
    .get(id);

  res.json({ product, images, bids, transaction: transaction || null });
});

// Create new crop listing (Farmer only)
router.post('/products', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const {
    crop_name,
    category = 'Vegetables',
    variety = 'Standard',
    quantity_kg,
    quality_grade = 'Grade A',
    harvest_date,
    location,
    district = 'Shivamogga',
    expected_price_per_kg,
    min_price_per_kg,
    description = '',
    image_url = '',
  } = req.body || {};

  if (!crop_name || !quantity_kg || !harvest_date || !location || !expected_price_per_kg || !min_price_per_kg) {
    res.status(400).json({ error: 'Crop name, quantity, harvest date, location, expected price, and minimum price are required.' });
    return;
  }

  const qty = Number(quantity_kg);
  const expected = Number(expected_price_per_kg);
  const minPrice = Number(min_price_per_kg);

  if (qty <= 0 || expected <= 0 || minPrice <= 0) {
    res.status(400).json({ error: 'Quantity and prices must be positive numbers.' });
    return;
  }
  if (minPrice > expected) {
    res.status(400).json({ error: 'Minimum acceptable price cannot exceed expected price.' });
    return;
  }

  const defaultImages: Record<string, string> = {
    Tomato: '/src/assets/images/crop_tomato_crates_1796023524854.jpg',
    Rice: '/src/assets/images/crop_paddy_rice_1796023525408.jpg',
    Onion: '/src/assets/images/crop_red_onions_1796023525432.jpg',
  };

  const finalImage = String(image_url || defaultImages[crop_name] || '').trim();

  const createTx = db.transaction(() => {
    const productId = Number(
      db
        .prepare(
          `INSERT INTO products (farmer_id, crop_name, category, variety, quantity_kg, quality_grade, harvest_date, location, district, expected_price_per_kg, min_price_per_kg, current_highest_bid, status, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'open', ?)`
        )
        .run(
          req.user!.id,
          String(crop_name).trim(),
          String(category).trim(),
          String(variety).trim(),
          qty,
          String(quality_grade),
          String(harvest_date),
          String(location).trim(),
          String(district).trim(),
          expected,
          minPrice,
          String(description).trim()
        ).lastInsertRowid
    );

    if (finalImage) {
      db.prepare(`INSERT INTO product_images (product_id, image_url, is_primary) VALUES (?, ?, 1)`).run(
        productId,
        finalImage
      );
    }

    const rewardResult = awardFarmerPoints(
      db,
      req.user!.id,
      'product_listed',
      `prod_${productId}`,
      `Listed ${qty} kg of ${crop_name}`
    );

    if (description && String(description).trim().length >= 15) {
      awardFarmerPoints(
        db,
        req.user!.id,
        'accurate_data_bonus',
        `acc_${productId}`,
        `Accurate harvest & quality details for ${crop_name}`
      );
    }

    return { productId, rewardResult };
  });

  const { productId, rewardResult } = createTx();
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  res.status(201).json({ product, rewardResult, message: 'Crop listing published to live marketplace!' });
});

// Update listing (Farmer owner only, when still open)
router.put('/products/:id', authenticate, requireRole('farmer', 'admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;

  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only edit your own crop listings.' });
    return;
  }
  if (existing.status === 'sold') {
    res.status(400).json({ error: 'Completed/sold listings cannot be modified.' });
    return;
  }

  const { quantity_kg, expected_price_per_kg, min_price_per_kg, quality_grade, harvest_date, location, description, status } =
    req.body || {};

  db.prepare(
    `UPDATE products
     SET quantity_kg = COALESCE(?, quantity_kg),
         expected_price_per_kg = COALESCE(?, expected_price_per_kg),
         min_price_per_kg = COALESCE(?, min_price_per_kg),
         quality_grade = COALESCE(?, quality_grade),
         harvest_date = COALESCE(?, harvest_date),
         location = COALESCE(?, location),
         description = COALESCE(?, description),
         status = COALESCE(?, status)
     WHERE id = ?`
  ).run(
    quantity_kg ?? null,
    expected_price_per_kg ?? null,
    min_price_per_kg ?? null,
    quality_grade ?? null,
    harvest_date ?? null,
    location ?? null,
    description ?? null,
    status && ['open', 'closed'].includes(status) ? status : null,
    id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({ product: updated });
});

// Delete listing (Farmer owner or Admin, if not sold)
router.delete('/products/:id', authenticate, requireRole('farmer', 'admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;

  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.farmer_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own listings.' });
    return;
  }
  if (existing.status === 'sold') {
    res.status(400).json({ error: 'Cannot delete a sold listing with a recorded financial transaction.' });
    return;
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true, message: 'Listing deleted.' });
});

// Farmer Dashboard Summary
router.get('/farmer/dashboard', authenticate, requireRole('farmer'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const farmerId = req.user!.id;

  const listings = db
    .prepare(
      `SELECT p.*,
              (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY is_primary DESC LIMIT 1) as primary_image,
              (SELECT COUNT(*) FROM bids WHERE product_id = p.id) as bid_count
       FROM products p WHERE p.farmer_id = ? ORDER BY p.created_at DESC`
    )
    .all(farmerId) as any[];

  const activeBids = db
    .prepare(
      `SELECT b.*, p.crop_name, p.quantity_kg as listing_qty, p.expected_price_per_kg,
              u.name as buyer_name, COALESCE(bp.company_name, u.name) as company_name
       FROM bids b
       JOIN products p ON b.product_id = p.id
       JOIN users u ON b.buyer_id = u.id
       LEFT JOIN buyer_profiles bp ON u.id = bp.user_id
       WHERE p.farmer_id = ? AND b.status = 'active' AND p.status = 'open'
       ORDER BY b.created_at DESC`
    )
    .all(farmerId) as any[];

  const transactions = db
    .prepare(
      `SELECT t.*, p.crop_name, p.variety, u.name as buyer_name, COALESCE(bp.company_name, u.name) as company_name
       FROM transactions t
       JOIN products p ON t.product_id = p.id
       JOIN users u ON t.buyer_id = u.id
       LEFT JOIN buyer_profiles bp ON u.id = bp.user_id
       WHERE t.farmer_id = ?
       ORDER BY t.created_at DESC`
    )
    .all(farmerId) as any[];

  const reward = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(farmerId) as any;

  const highestBid = activeBids.length > 0 ? Math.max(...activeBids.map((b) => b.amount_per_kg)) : 0;
  const completedEarnings = transactions.reduce((sum, t) => sum + t.total_amount, 0);
  const potentialOpenEarnings = listings
    .filter((l) => l.status === 'open')
    .reduce((sum, l) => sum + (l.current_highest_bid > 0 ? l.current_highest_bid : l.expected_price_per_kg) * l.quantity_kg, 0);

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
    .all(farmerId);

  res.json({
    stats: {
      totalListings: listings.length,
      openListings: listings.filter((l) => l.status === 'open').length,
      activeBidsCount: activeBids.length,
      highestReceivedBid: highestBid,
      completedTransactions: transactions.length,
      totalRewardPoints: reward?.points_balance ?? 0,
      completedEarnings: Math.round(completedEarnings),
      estimatedEarnings: Math.round(completedEarnings + potentialOpenEarnings),
    },
    listings,
    activeBids,
    transactions,
    reward,
    notifications,
  });
});

export default router;
