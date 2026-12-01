import Database from 'better-sqlite3';
import path from 'path';

let dbInstance: Database.Database | null = null;

export function getDb(customPath?: string): Database.Database {
  if (dbInstance) return dbInstance;
  const dbPath = customPath || process.env.DB_PATH || path.resolve(process.cwd(), 'agriconnect.db');
  dbInstance = new Database(dbPath);
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');
  initializeSchema(dbInstance);
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'buyer', 'admin')),
      mobile TEXT NOT NULL,
      location TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT 'Shivamogga',
      state TEXT NOT NULL DEFAULT 'Karnataka',
      latitude REAL NOT NULL DEFAULT 13.9299,
      longitude REAL NOT NULL DEFAULT 75.5681,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS farmer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      farm_size_acres REAL NOT NULL DEFAULT 3.5,
      primary_crops TEXT NOT NULL DEFAULT 'Rice, Tomato',
      soil_type TEXT NOT NULL DEFAULT 'Red Loamy',
      irrigation_type TEXT NOT NULL DEFAULT 'Drip & Borewell',
      fpo_member TEXT DEFAULT '',
      kyc_status TEXT NOT NULL DEFAULT 'verified' CHECK (kyc_status IN ('pending', 'verified', 'rejected')),
      bio TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS buyer_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      business_type TEXT NOT NULL DEFAULT 'Wholesale Trader',
      gst_number TEXT DEFAULT '',
      license_no TEXT DEFAULT '',
      preferred_categories TEXT NOT NULL DEFAULT 'Vegetables, Grains',
      kyc_status TEXT NOT NULL DEFAULT 'verified' CHECK (kyc_status IN ('pending', 'verified', 'rejected'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      crop_name TEXT NOT NULL,
      category TEXT NOT NULL,
      variety TEXT NOT NULL DEFAULT 'Standard',
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      quality_grade TEXT NOT NULL CHECK (quality_grade IN ('Grade A', 'Grade B', 'Organic Premium', 'Export Quality')),
      harvest_date TEXT NOT NULL,
      location TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT 'Shivamogga',
      latitude REAL NOT NULL DEFAULT 13.9299,
      longitude REAL NOT NULL DEFAULT 75.5681,
      expected_price_per_kg REAL NOT NULL CHECK (expected_price_per_kg > 0),
      min_price_per_kg REAL NOT NULL CHECK (min_price_per_kg > 0),
      current_highest_bid REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'sold')),
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      image_url TEXT NOT NULL,
      is_primary INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bids (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_per_kg REAL NOT NULL CHECK (amount_per_kg > 0),
      quantity_kg REAL NOT NULL CHECK (quantity_kg > 0),
      total_amount REAL NOT NULL CHECK (total_amount > 0),
      message TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'outbid', 'accepted', 'rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL UNIQUE REFERENCES products(id),
      bid_id INTEGER NOT NULL UNIQUE REFERENCES bids(id),
      farmer_id INTEGER NOT NULL REFERENCES users(id),
      buyer_id INTEGER NOT NULL REFERENCES users(id),
      final_price_per_kg REAL NOT NULL,
      quantity_kg REAL NOT NULL,
      total_amount REAL NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'completed' CHECK (payment_status IN ('pending', 'completed', 'refunded')),
      receipt_number TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      balance REAL NOT NULL DEFAULT 0 CHECK (balance >= 0),
      currency TEXT NOT NULL DEFAULT 'INR',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_id INTEGER NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('deposit', 'payment', 'refund', 'equipment_purchase')),
      amount REAL NOT NULL CHECK (amount > 0),
      reference_id TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed')),
      balance_after REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
      lifetime_earned INTEGER NOT NULL DEFAULT 0,
      lifetime_redeemed INTEGER NOT NULL DEFAULT 0,
      tier TEXT NOT NULL DEFAULT 'Seedling',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reward_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      points INTEGER NOT NULL CHECK (points > 0),
      max_per_user INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS reward_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_key TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      points_delta INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('earn', 'redeem')),
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(farmer_id, event_key, reference_id)
    );

    CREATE TABLE IF NOT EXISTS equipment_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      brand TEXT NOT NULL,
      price REAL NOT NULL CHECK (price > 0),
      discount_percent INTEGER NOT NULL DEFAULT 0,
      sponsored_offer_text TEXT DEFAULT '',
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      max_points_redeemable INTEGER NOT NULL DEFAULT 200,
      stock INTEGER NOT NULL DEFAULT 25,
      description TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '{}',
      image_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS equipment_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_number TEXT NOT NULL UNIQUE,
      total_mrp REAL NOT NULL,
      points_used INTEGER NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      final_paid REAL NOT NULL,
      payment_method TEXT NOT NULL,
      order_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (order_status IN ('confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
      delivery_address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      related_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop_name TEXT NOT NULL,
      market_name TEXT NOT NULL,
      district TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'Karnataka',
      date TEXT NOT NULL,
      modal_price_per_kg REAL NOT NULL,
      min_price_per_kg REAL NOT NULL,
      max_price_per_kg REAL NOT NULL,
      demand_index REAL NOT NULL DEFAULT 75,
      season TEXT NOT NULL DEFAULT 'Kharif',
      is_simulated INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ai_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      crop_name TEXT DEFAULT '',
      query TEXT NOT NULL,
      recommendation_text TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      source_mode TEXT NOT NULL DEFAULT 'simulated_engine',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_status_category ON products(status, category);
    CREATE INDEX IF NOT EXISTS idx_products_farmer ON products(farmer_id);
    CREATE INDEX IF NOT EXISTS idx_bids_product_amount ON bids(product_id, amount_per_kg DESC);
    CREATE INDEX IF NOT EXISTS idx_bids_buyer ON bids(buyer_id);
    CREATE INDEX IF NOT EXISTS idx_market_prices_crop_market ON market_prices(crop_name, market_name, date);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id, created_at DESC);
  `);

  migrateEquipmentOrderCancellationStatus(db);
}

function migrateEquipmentOrderCancellationStatus(db: Database.Database): void {
  const definition = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'equipment_orders'")
    .get() as { sql: string } | undefined;
  if (!definition || definition.sql.includes("'cancelled'")) return;

  db.transaction(() => {
    db.exec(`
      CREATE TABLE equipment_orders_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        order_number TEXT NOT NULL UNIQUE,
        total_mrp REAL NOT NULL,
        points_used INTEGER NOT NULL DEFAULT 0,
        discount_amount REAL NOT NULL DEFAULT 0,
        final_paid REAL NOT NULL,
        payment_method TEXT NOT NULL,
        order_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (order_status IN ('confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
        delivery_address TEXT NOT NULL,
        items_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO equipment_orders_new (
        id, user_id, order_number, total_mrp, points_used, discount_amount, final_paid,
        payment_method, order_status, delivery_address, items_json, created_at
      )
      SELECT id, user_id, order_number, total_mrp, points_used, discount_amount, final_paid,
             payment_method, order_status, delivery_address, items_json, created_at
      FROM equipment_orders;
      DROP TABLE equipment_orders;
      ALTER TABLE equipment_orders_new RENAME TO equipment_orders;
    `);
  })();
}
