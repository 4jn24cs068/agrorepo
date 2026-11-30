import type Database from 'better-sqlite3';
import { hashPassword } from './middleware/auth.ts';
import { awardFarmerPoints } from './services/rewards.ts';
import { marketModel } from './ml/pricePredictor.ts';

// Local demonstration password used exclusively for seeded local demo accounts
const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'AgriDemo@2026';

export function seedDatabaseIfEmpty(db: Database.Database): void {
  const userCount = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (userCount.cnt > 0) {
    marketModel.train(db);
    return;
  }

  const demoHash = hashPassword(DEMO_PASSWORD);

  const seedAll = db.transaction(() => {
    // 1. Seed Reward Rules
    const rules = [
      ['registration_completed', 'Welcome Registration Bonus', 'Awarded once when a farmer creates a free AgriConnect AI account.', 100, 1],
      ['profile_completed', 'Verified Farm Profile Bonus', 'Awarded for completing farm acreage, soil, and irrigation details.', 150, 1],
      ['product_listed', 'New Crop Listing Reward', 'Awarded for each verified produce listing published on the marketplace.', 75, 0],
      ['transaction_completed', 'Completed Direct Sale Reward', 'Awarded upon successful live bid acceptance and buyer settlement.', 250, 0],
      ['accurate_data_bonus', 'Quality & Harvest Accuracy Bonus', 'Awarded for uploading clear produce details and timely harvest dates.', 50, 0],
    ] as const;

    const insertRule = db.prepare(
      `INSERT INTO reward_rules (event_key, title, description, points, max_per_user, is_active) VALUES (?, ?, ?, ?, ?, 1)`
    );
    for (const r of rules) insertRule.run(...r);

    // 2. Seed Admin (ID 1)
    const insertUser = db.prepare(
      `INSERT INTO users (name, email, password_hash, role, mobile, location, district, state, latitude, longitude, preferred_language, is_verified, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Karnataka', ?, ?, ?, 1, 1)`
    );

    const adminId = Number(
      insertUser.run(
        'Dr. Ananya Rao (Admin)',
        'admin@agriconnect.in',
        demoHash,
        'admin',
        '9845000001',
        'JNNCE Campus, Navule, Shivamogga',
        'Shivamogga',
        13.9422,
        75.5735,
        'en'
      ).lastInsertRowid
    );

    // 3. Seed 10 Farmers (First one is primary demo farmer: Ramesh Gowda)
    const farmersData = [
      ['Ramesh Gowda', 'farmer@agriconnect.in', '9845112201', 'Sagara Road, Holehonnur', 'Shivamogga', 14.0012, 75.6721, 'kn', 4.5, 'Tomato, Paddy Rice, Green Chilli', 'Red Loamy', 'Drip & Canal', 'Malnad Rythu FPO'],
      ['Basavaraj Patil', 'basavaraj.patil@agriconnect.in', '9845112202', 'Shikaripura Taluk', 'Shivamogga', 14.2704, 75.3587, 'kn', 6.0, 'Maize, Cotton, Paddy Rice', 'Black Cotton Soil', 'Borewell', 'Shikaripura Growers Co-op'],
      ['Lakshmi Devi', 'lakshmi.devi@agriconnect.in', '9845112203', 'Bhadravathi Rural', 'Shivamogga', 13.8485, 75.7050, 'kn', 3.2, 'Tomato, Onion, Sugarcane', 'Alluvial Loam', 'Canal Irrigation', 'Bhadra Farmers Guild'],
      ['Manjunath Hegde', 'manjunath.hegde@agriconnect.in', '9845112204', 'Thirthahalli Valley', 'Shivamogga', 13.6889, 75.2450, 'kn', 5.5, 'Arecanut, Chilli, Paddy Rice', 'Laterite Loam', 'Sprinkler', 'Western Ghats Organic FPO'],
      ['Suresh Naik', 'suresh.naik@agriconnect.in', '9845112205', 'Harihar Road', 'Davangere', 14.5142, 75.8030, 'kn', 8.0, 'Maize, Cotton, Onion', 'Medium Black', 'Drip Irrigation', 'Davangere Maize FPO'],
      ['Kavitha Deshmukh', 'kavitha.d@agriconnect.in', '9845112206', 'Gokak Belt', 'Belagavi', 16.1691, 74.8239, 'kn', 7.2, 'Sugarcane, Wheat, Onion', 'Deep Black', 'Canal & Drip', 'Krishna Basin FPO'],
      ['Prakash Shetty', 'prakash.shetty@agriconnect.in', '9845112207', 'Arkalgud Hobli', 'Hassan', 12.7659, 76.0566, 'kn', 4.0, 'Potato, Tomato, Maize', 'Red Sandy Loam', 'Rainfed & Borewell', 'Hassan Potato Growers'],
      ['Harish Kumar', 'harish.kumar@agriconnect.in', '9845112208', 'Maddur Taluk', 'Mandya', 12.5844, 77.0439, 'hi', 5.0, 'Sugarcane, Paddy Rice, Tomato', 'Fertile Alluvial', 'KRS Canal', 'Cauvery Rythu Sangha'],
      ['Shankara Murthy', 'shankara.m@agriconnect.in', '9845112209', 'Byadgi Market Road', 'Haveri', 14.6776, 75.4892, 'kn', 4.8, 'Chilli, Cotton, Onion', 'Black Clay Loam', 'Drip Irrigation', 'Byadgi Spice Collective'],
      ['Nagarajappa B', 'nagarajappa.b@agriconnect.in', '9845112210', 'Sira Road', 'Tumakuru', 13.7412, 76.9041, 'en', 6.5, 'Onion, Groundnut, Tomato', 'Red Loamy', 'Solar Borewell', 'Tumakuru Horti FPO'],
    ] as const;

    const insertFarmerProfile = db.prepare(
      `INSERT INTO farmer_profiles (user_id, farm_size_acres, primary_crops, soil_type, irrigation_type, fpo_member, kyc_status, bio)
       VALUES (?, ?, ?, ?, ?, ?, 'verified', ?)`
    );

    const farmerIds: number[] = [];
    for (const f of farmersData) {
      const fid = Number(
        insertUser.run(f[0], f[1], demoHash, 'farmer', f[2], f[3], f[4], f[5], f[6], f[7]).lastInsertRowid
      );
      farmerIds.push(fid);
      insertFarmerProfile.run(
        fid,
        f[8],
        f[9],
        f[10],
        f[11],
        f[12],
        `Direct-to-market farmer cultivating ${f[9]} in ${f[4]} district.`
      );
      awardFarmerPoints(db, fid, 'registration_completed', `reg_${fid}`, 'Welcome Registration Bonus');
      awardFarmerPoints(db, fid, 'profile_completed', `prof_${fid}`, 'Verified Farm Profile Bonus');
    }

    // 4. Seed 10 Buyers (First two are demo buyers for easy multi-buyer bidding demo!)
    const buyersData = [
      ['Vikram Mehta', 'buyer@agriconnect.in', '9900112201', 'Yeshwanthpur Market Yard', 'Bengaluru', 13.0285, 77.5406, 'en', 'FreshBasket Retail Pvt Ltd', 'Supermarket Chain', '29AAACF1234K1Z5', 'APMC-BLR-8821', 'Tomato, Onion, Potato', 350000],
      ['Priya Nair', 'buyer2@agriconnect.in', '9900112202', 'APMC Yard, Sagar Road', 'Shivamogga', 13.9344, 75.5612, 'kn', 'Malnad Agro Exports', 'Wholesale & Export', '29AABCM5512N1Z9', 'APMC-SMG-4410', 'Tomato, Rice, Chilli', 320000],
      ['Arjun Kulkarni', 'arjun.kulkarni@agriconnect.in', '9900112203', 'P B Road Mandi', 'Dharwad', 15.3647, 75.1240, 'kn', 'Deccan Grain Mills', 'Agri Processor', '29AAACD8820P1Z1', 'APMC-HBL-2190', 'Rice, Wheat, Maize', 450000],
      ['Deepak Agarwal', 'deepak.agarwal@agriconnect.in', '9900112204', 'Bandipalya APMC', 'Mysuru', 12.2662, 76.6634, 'hi', 'Cauvery Fresh Foods', 'Food Processing', '29AAACC3341R1Z2', 'APMC-MYS-1105', 'Tomato, Sugarcane, Onion', 280000],
      ['Zoya Khan', 'zoya.khan@agriconnect.in', '9900112205', 'KR Market Hub', 'Bengaluru', 12.9634, 77.5754, 'en', 'UrbanGrocers Direct', 'Quick Commerce', '29AAACU9901T1Z4', 'APMC-BLR-6672', 'Tomato, Potato, Chilli', 310000],
      ['Raghavendra Rao', 'raghavendra.rao@agriconnect.in', '9900112206', 'Nehru Gunj Yard', 'Kalaburagi', 17.3297, 76.8343, 'kn', 'Kalyana Pulses & Grains', 'Wholesale Trader', '29AAACK7731D1Z8', 'APMC-KLB-3309', 'Wheat, Cotton, Maize', 500000],
      ['Meera Sundaram', 'meera.s@agriconnect.in', '9900112207', 'Koyambedu Hub', 'Chennai', 13.0694, 80.1948, 'ta', 'SouthSpice Exports', 'Spice Exporter', '33AAACS4412M1Z3', 'TN-EXP-9910', 'Chilli, Rice, Onion', 420000],
      ['Siddharth Joshi', 'siddharth.j@agriconnect.in', '9900112208', 'Belagavi APMC', 'Belagavi', 15.8497, 74.4977, 'mr', 'Sahyadri Sugar & Mills', 'Industrial Buyer', '29AAACS1188L1Z7', 'APMC-BGM-5521', 'Sugarcane, Maize, Wheat', 600000],
      ['Anitha Reddy', 'anitha.reddy@agriconnect.in', '9900112209', 'Bowenpally Mandi', 'Hyderabad', 17.4697, 78.4770, 'te', 'Telangana Fresh Supply', 'Regional Distributor', '36AAACT6621H1Z6', 'TS-MKT-7741', 'Tomato, Cotton, Chilli', 295000],
      ['Karthik Verma', 'karthik.v@agriconnect.in', '9900112210', 'Hassan Mandi Road', 'Hassan', 13.0068, 76.1004, 'en', 'Highland Agro Traders', 'Wholesale Trader', '29AAACH2209B1Z0', 'APMC-HSN-1920', 'Potato, Tomato, Maize', 240000],
    ] as const;

    const insertBuyerProfile = db.prepare(
      `INSERT INTO buyer_profiles (user_id, company_name, business_type, gst_number, license_no, preferred_categories, kyc_status)
       VALUES (?, ?, ?, ?, ?, ?, 'verified')`
    );
    const insertWallet = db.prepare(
      `INSERT INTO wallets (user_id, balance, currency) VALUES (?, ?, 'INR')`
    );
    const insertWalletTx = db.prepare(
      `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
       VALUES (?, ?, 'deposit', ?, ?, 'Initial prepaid escrow wallet funding (Simulated)', 'completed', ?)`
    );

    const buyerIds: number[] = [];
    for (const b of buyersData) {
      const bid = Number(
        insertUser.run(b[0], b[1], demoHash, 'buyer', b[2], b[3], b[4], b[5], b[6], b[7]).lastInsertRowid
      );
      buyerIds.push(bid);
      insertBuyerProfile.run(bid, b[8], b[9], b[10], b[11], b[12]);
      const walletId = Number(insertWallet.run(bid, b[13]).lastInsertRowid);
      insertWalletTx.run(walletId, bid, b[13], `INIT-${bid}`, b[13]);
    }

    // 5. Seed 22 Crop Listings (Listing #1 is flagship 500 kg Hybrid Nati Tomatoes by Ramesh Gowda!)
    const IMG_TOMATO = '/src/assets/images/crop_tomato_crates_1796023524854.jpg';
    const IMG_RICE = '/src/assets/images/crop_paddy_rice_1796023525408.jpg';
    const IMG_ONION = '/src/assets/images/crop_red_onions_1796023525432.jpg';

    const listingsData = [
      // Open listings (19)
      [farmerIds[0], 'Tomato', 'Vegetables', 'Hybrid Nati (Shivamogga)', 500, 'Grade A', '2026-11-28', 'Holehonnur, Shivamogga', 'Shivamogga', 14.0012, 75.6721, 34, 28, 'open', 'Freshly harvested morning lot of firm Hybrid Nati tomatoes sorted in 25kg crates. Zero bruising, ready for direct dispatch.', IMG_TOMATO],
      [farmerIds[0], 'Rice', 'Grains', 'Sona Masoori Aged', 1200, 'Export Quality', '2026-11-20', 'Sagara Road, Shivamogga', 'Shivamogga', 13.9510, 75.5810, 56, 48, 'open', 'Clean aged Sona Masoori paddy milled to uniform grain length with 12% moisture.', IMG_RICE],
      [farmerIds[1], 'Maize', 'Grains', 'Yellow Hybrid Maize', 2000, 'Grade A', '2026-11-22', 'Shikaripura, Shivamogga', 'Shivamogga', 14.2704, 75.3587, 25, 21, 'open', 'Sun-dried yellow hybrid maize suitable for poultry feed and starch mills.', ''],
      [farmerIds[2], 'Onion', 'Vegetables', 'Bhima Super Red', 800, 'Grade A', '2026-11-25', 'Bhadravathi, Shivamogga', 'Shivamogga', 13.8485, 75.7050, 38, 30, 'open', 'Cured medium-large red onions with tight outer skin and high shelf life.', IMG_ONION],
      [farmerIds[3], 'Chilli', 'Spices', 'Byadgi Kaddi Dry', 350, 'Organic Premium', '2026-11-18', 'Thirthahalli, Shivamogga', 'Shivamogga', 13.6889, 75.2450, 215, 185, 'open', 'Pesticide-free shade-dried Byadgi chillies with deep natural ASTA color.', ''],
      [farmerIds[4], 'Cotton', 'Cash Crops', 'Bt Long Staple', 1500, 'Grade A', '2026-11-21', 'Harihar, Davangere', 'Davangere', 14.5142, 75.8030, 74, 65, 'open', 'Clean machine-picked raw cotton bales with 30mm staple length.', ''],
      [farmerIds[5], 'Wheat', 'Grains', 'Sharbati Premium', 1800, 'Export Quality', '2026-11-15', 'Gokak, Belagavi', 'Belagavi', 16.1691, 74.8239, 34, 29, 'open', 'Golden Sharbati wheat cleaned and bagged in 50kg jute sacks.', ''],
      [farmerIds[6], 'Potato', 'Vegetables', 'Kufri Jyoti Table', 1000, 'Grade A', '2026-11-26', 'Arkalgud, Hassan', 'Hassan', 12.7659, 76.0566, 28, 22, 'open', 'Uniform medium-sized table potatoes brushed clean of soil.', ''],
      [farmerIds[7], 'Sugarcane', 'Cash Crops', 'CO-86032 High Brix', 5000, 'Grade A', '2026-11-27', 'Maddur, Mandya', 'Mandya', 12.5844, 77.0439, 4.2, 3.5, 'open', 'Freshly cut high-sucrose sugarcane suitable for jaggery units and mills.', ''],
      [farmerIds[8], 'Chilli', 'Spices', 'Guntur Teja S17', 450, 'Grade A', '2026-11-19', 'Byadgi, Haveri', 'Haveri', 14.6776, 75.4892, 195, 165, 'open', 'High-pungency red chillies sorted and stem-trimmed.', ''],
      [farmerIds[9], 'Onion', 'Vegetables', 'Arka Kalyan Red', 950, 'Grade B', '2026-11-24', 'Sira Road, Tumakuru', 'Tumakuru', 13.7412, 76.9041, 32, 25, 'open', 'Bulk red onions ideal for wholesale mandi redistribution.', IMG_ONION],
      [farmerIds[1], 'Cotton', 'Cash Crops', 'DCH-32 Extra Long', 900, 'Export Quality', '2026-11-17', 'Shikaripura, Shivamogga', 'Shivamogga', 14.2704, 75.3587, 82, 72, 'open', 'Extra-long staple cotton cultivated with drip irrigation.', ''],
      [farmerIds[2], 'Tomato', 'Vegetables', 'Arka Rakshak F1', 650, 'Organic Premium', '2026-11-28', 'Bhadravathi, Shivamogga', 'Shivamogga', 13.8485, 75.7050, 38, 31, 'open', 'Thick-skinned salad and processing grade tomatoes harvested early morning.', IMG_TOMATO],
      [farmerIds[3], 'Rice', 'Grains', 'Rajamudi Heritage Red', 600, 'Organic Premium', '2026-11-14', 'Thirthahalli, Shivamogga', 'Shivamogga', 13.6889, 75.2450, 88, 75, 'open', 'Traditional Malnad heritage unpolished red rice.', IMG_RICE],
      [farmerIds[4], 'Maize', 'Grains', 'Sweet Corn Cob Lot', 700, 'Grade A', '2026-11-27', 'Harihar, Davangere', 'Davangere', 14.5142, 75.8030, 30, 24, 'open', 'Fresh tender sweet corn harvested for urban supermarkets.', ''],
      [farmerIds[5], 'Onion', 'Vegetables', 'Nashik Red Grade-1', 1400, 'Export Quality', '2026-11-23', 'Gokak, Belagavi', 'Belagavi', 16.1691, 74.8239, 41, 34, 'open', '55mm+ uniform export-grade red onions.', IMG_ONION],
      [farmerIds[6], 'Potato', 'Vegetables', 'Chipsona Processing', 1600, 'Grade A', '2026-11-21', 'Arkalgud, Hassan', 'Hassan', 12.7659, 76.0566, 31, 26, 'open', 'Low-sugar Chipsona potatoes ideal for wafers and fries processors.', ''],
      [farmerIds[7], 'Rice', 'Grains', 'IR-64 Parboiled', 2500, 'Grade A', '2026-11-16', 'Maddur, Mandya', 'Mandya', 12.5844, 77.0439, 44, 38, 'open', 'Bulk wholesale parboiled IR-64 rice in 50kg PP bags.', IMG_RICE],
      [farmerIds[9], 'Tomato', 'Vegetables', 'Sankranti Roma', 420, 'Grade A', '2026-11-29', 'Sira Road, Tumakuru', 'Tumakuru', 13.7412, 76.9041, 33, 27, 'open', 'Deep red pulpy Roma tomatoes for ketchup and retail.', IMG_TOMATO],
      [farmerIds[8], 'Other', 'Spices', 'Salem Turmeric Finger', 550, 'Organic Premium', '2026-11-12', 'Byadgi, Haveri', 'Haveri', 14.6776, 75.4892, 138, 115, 'open', 'High-curcumin (4.8%) polished dried turmeric fingers.', ''],
      // Sold/completed historical listings (2) for rich transaction history
      [farmerIds[0], 'Tomato', 'Vegetables', 'Nati First Pick', 400, 'Grade A', '2026-11-10', 'Holehonnur, Shivamogga', 'Shivamogga', 14.0012, 75.6721, 32, 26, 'sold', 'Completed farmgate sale of fresh Nati tomatoes.', IMG_TOMATO],
      [farmerIds[3], 'Rice', 'Grains', 'Jyothi Red Rice', 1000, 'Grade A', '2026-11-08', 'Thirthahalli, Shivamogga', 'Shivamogga', 13.6889, 75.2450, 52, 45, 'sold', 'Completed bulk paddy rice sale to Deccan Grain Mills.', IMG_RICE],
    ] as const;

    const insertProduct = db.prepare(
      `INSERT INTO products (farmer_id, crop_name, category, variety, quantity_kg, quality_grade, harvest_date, location, district, latitude, longitude, expected_price_per_kg, min_price_per_kg, current_highest_bid, status, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    );
    const insertProdImg = db.prepare(
      `INSERT INTO product_images (product_id, image_url, is_primary) VALUES (?, ?, 1)`
    );

    const productIds: number[] = [];
    for (const p of listingsData) {
      const pid = Number(
        insertProduct.run(
          p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], p[9], p[10], p[11], p[12], p[13], p[14]
        ).lastInsertRowid
      );
      productIds.push(pid);
      if (p[15]) {
        insertProdImg.run(pid, p[15]);
      }
      awardFarmerPoints(db, p[0], 'product_listed', `prod_${pid}`, `Listed ${p[4]} kg ${p[1]}`);
    }

    // 6. Seed 32+ Historical & Active Bids across listings
    const insertBid = db.prepare(
      `INSERT INTO bids (product_id, buyer_id, amount_per_kg, quantity_kg, total_amount, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`
    );

    // Listing #1 (500 kg Tomato) starts with 2 competitive opening bids so live bidding chart looks alive
    insertBid.run(productIds[0], buyerIds[2], 29.0, 500, 14500, 'Opening wholesale quote from Dharwad.', 'outbid', '-45 minutes');
    insertBid.run(productIds[0], buyerIds[3], 30.5, 500, 15250, 'Ready for immediate pickup at Holehonnur.', 'active', '-18 minutes');
    db.prepare('UPDATE products SET current_highest_bid = 30.5 WHERE id = ?').run(productIds[0]);

    // Seed bids on open listings 1..18
    const bidPairs = [
      [1, 2, 49, 1200, 'outbid', '-4 hours'],
      [1, 7, 52, 1200, 'outbid', '-2 hours'],
      [1, 0, 54, 1200, 'active', '-30 minutes'],
      [2, 2, 22, 2000, 'outbid', '-5 hours'],
      [2, 5, 23.5, 2000, 'active', '-1 hour'],
      [3, 0, 32, 800, 'outbid', '-3 hours'],
      [3, 4, 34, 800, 'outbid', '-90 minutes'],
      [3, 1, 36, 800, 'active', '-20 minutes'],
      [4, 6, 190, 350, 'outbid', '-6 hours'],
      [4, 1, 202, 350, 'outbid', '-2 hours'],
      [4, 8, 210, 350, 'active', '-25 minutes'],
      [5, 5, 66, 1500, 'outbid', '-4 hours'],
      [5, 8, 70, 1500, 'active', '-50 minutes'],
      [6, 2, 30, 1800, 'outbid', '-7 hours'],
      [6, 7, 32.5, 1800, 'active', '-1 hour'],
      [7, 4, 24, 1000, 'outbid', '-3 hours'],
      [7, 9, 26, 1000, 'active', '-40 minutes'],
      [8, 7, 3.8, 5000, 'active', '-2 hours'],
      [9, 6, 175, 450, 'outbid', '-5 hours'],
      [9, 8, 184, 450, 'active', '-35 minutes'],
      [10, 0, 27, 950, 'outbid', '-4 hours'],
      [10, 3, 29.5, 950, 'active', '-15 minutes'],
      [11, 5, 75, 900, 'active', '-2 hours'],
      [12, 0, 33, 650, 'outbid', '-3 hours'],
      [12, 4, 35.5, 650, 'active', '-22 minutes'],
      [13, 1, 79, 600, 'outbid', '-5 hours'],
      [13, 0, 84, 600, 'active', '-45 minutes'],
      [14, 4, 26, 700, 'active', '-1 hour'],
      [15, 3, 36, 1400, 'active', '-30 minutes'],
      [16, 9, 28, 1600, 'active', '-2 hours'],
      [17, 2, 40, 2500, 'active', '-3 hours'],
      [18, 1, 29, 420, 'active', '-12 minutes'],
    ] as const;

    for (const bp of bidPairs) {
      const pid = productIds[bp[0]];
      const bidId = buyerIds[bp[1]];
      const total = Number((bp[2] * bp[3]).toFixed(2));
      insertBid.run(pid, bidId, bp[2], bp[3], total, 'Verified mandi bid.', bp[4], bp[5]);
      if (bp[4] === 'active') {
        db.prepare('UPDATE products SET current_highest_bid = ? WHERE id = ?').run(bp[2], pid);
      }
    }

    // Seed completed transactions for sold listings 20 & 21
    const soldBid1 = Number(
      insertBid.run(productIds[20], buyerIds[0], 33, 400, 13200, 'Accepted farmgate bid.', 'accepted', '-10 days').lastInsertRowid
    );
    db.prepare(`UPDATE products SET current_highest_bid = 33, closed_at = datetime('now', '-10 days') WHERE id = ?`).run(productIds[20]);
    db.prepare(
      `INSERT INTO transactions (product_id, bid_id, farmer_id, buyer_id, final_price_per_kg, quantity_kg, total_amount, payment_status, receipt_number, created_at)
       VALUES (?, ?, ?, ?, 33, 400, 13200, 'completed', 'RCP-2026-1001', datetime('now', '-10 days'))`
    ).run(productIds[20], soldBid1, farmerIds[0], buyerIds[0]);
    awardFarmerPoints(db, farmerIds[0], 'transaction_completed', `tx_${productIds[20]}`, 'Sold 400 kg Tomato');

    const soldBid2 = Number(
      insertBid.run(productIds[21], buyerIds[2], 51, 1000, 51000, 'Accepted bulk grain bid.', 'accepted', '-14 days').lastInsertRowid
    );
    db.prepare(`UPDATE products SET current_highest_bid = 51, closed_at = datetime('now', '-14 days') WHERE id = ?`).run(productIds[21]);
    db.prepare(
      `INSERT INTO transactions (product_id, bid_id, farmer_id, buyer_id, final_price_per_kg, quantity_kg, total_amount, payment_status, receipt_number, created_at)
       VALUES (?, ?, ?, ?, 51, 1000, 51000, 'completed', 'RCP-2026-1002', datetime('now', '-14 days'))`
    ).run(productIds[21], soldBid2, farmerIds[3], buyerIds[2]);
    awardFarmerPoints(db, farmerIds[3], 'transaction_completed', `tx_${productIds[21]}`, 'Sold 1000 kg Rice');

    // 7. Seed Agricultural Equipment Marketplace (8 realistic items, clearly simulated offers)
    const IMG_DRIP = '/src/assets/images/equip_drip_irrigation_1796023525988.jpg';
    const IMG_TRACTOR = '/src/assets/images/equip_compact_tractor_1796023526076.jpg';

    const equipmentData = [
      ['Jain Precision Drip Irrigation Kit (1 Acre)', 'Irrigation equipment', 'Jain Irrigation', 14500, 15, 'Simulated Farmer Subsidy Offer: Extra 15% Off + 300 pts redeemable', 1, 300, 18, 'Complete 1-acre inline drip irrigation lateral, venturi fertilizer injector, and screen filter.', JSON.stringify({ Coverage: '1 Acre', EmitterSpacing: '30 cm', Pressure: '1.0 bar', Warranty: '3 Years' }), IMG_DRIP],
      ['Mahindra Yuvraj 215 Compact Orchard Tractor + Sprayer', 'Tractors and machinery', 'Mahindra Agri', 285000, 8, 'Simulated Partner Offer: ₹22,800 Farmer Rebate', 1, 500, 5, '15 HP compact tractor bundled with 200L boom sprayer attachment for vegetable rows.', JSON.stringify({ Engine: '15 HP Single Cyl', PTO: '12 HP', Tank: '200 Litres', Drive: '2WD' }), IMG_TRACTOR],
      ['Aspee 16L Battery Knapsack Sprayer', 'Sprayers', 'Aspee Agro', 3600, 12, 'Simulated Co-op Offer: Free Brass Nozzle Set', 1, 150, 42, '12V 12Ah rechargeable battery knapsack sprayer delivering 4 hours continuous mist.', JSON.stringify({ Tank: '16 Litres', Battery: '12V 12Ah', Pressure: '4.5 bar', Weight: '5.8 kg' }), ''],
      ['Arka Rakshak F1 Hybrid Tomato Seeds (100g)', 'Seeds', 'IIHR Certified', 1450, 10, 'Simulated FPO Bundle Discount', 0, 100, 85, 'Triple-disease-resistant high-yield hybrid tomato seeds developed for Karnataka climate.', JSON.stringify({ Purity: '99%', Germination: '92%', DaysToHarvest: '65-70 days' }), ''],
      ['IFFCO Nano Urea + Micronutrient Soil Kit', 'Fertilizers', 'IFFCO', 920, 5, 'Simulated Farmer Loyalty Price', 0, 100, 120, '2x 500ml Nano Urea liquid bottles with zinc-boron foliar booster.', JSON.stringify({ Nitrogen: '4% w/v Nano', Coverage: '2 Acres', Application: 'Foliar Spray' }), ''],
      ['Falcon Forged Carbon Steel Hand Weeder & Hoe Set', 'Farming tools', 'Falcon Tools', 1180, 10, '', 0, 100, 64, 'Ergonomic tempered steel 3-piece inter-cultivation hand tool set.', JSON.stringify({ Material: 'Carbon Steel', Grip: 'Anti-slip TPR', Weight: '1.6 kg' }), ''],
      ['Honda WB20XD 2-Inch High-Flow Irrigation Pump', 'Irrigation equipment', 'Honda Power', 22900, 10, 'Simulated Monsoon Prep Offer: 10% Off', 1, 350, 12, 'Self-priming 4-stroke petrol water pump with 620 L/min discharge.', JSON.stringify({ FlowRate: '620 L/min', Engine: 'GX120 4-Stroke', Suction: '8 meters' }), IMG_DRIP],
      ['KisanCraft Multi-Crop Brush Cutter & Harvester', 'Harvesting equipment', 'KisanCraft', 16800, 12, 'Simulated Harvest Season Deal', 1, 250, 14, '52cc heavy-duty paddy and fodder harvester with grain collector guard.', JSON.stringify({ Displacement: '52 cc', Blade: '80T TCT Paddy Blade', Fuel: 'Petrol 2-Stroke' }), IMG_TRACTOR],
    ] as const;

    const insertEquip = db.prepare(
      `INSERT INTO equipment_products (name, category, brand, price, discount_percent, sponsored_offer_text, is_sponsored, max_points_redeemable, stock, description, specs_json, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const eq of equipmentData) insertEquip.run(...eq);

    // 8. Seed 140+ Historical Market Price Records across 10 crops & 7 Karnataka markets for ML & Analytics
    const cropsBase: Record<string, { base: number; season: string; demand: number }> = {
      Tomato: { base: 31, season: 'Rabi', demand: 88 },
      Rice: { base: 52, season: 'Kharif', demand: 82 },
      Onion: { base: 35, season: 'Rabi', demand: 85 },
      Potato: { base: 27, season: 'Rabi', demand: 76 },
      Maize: { base: 24, season: 'Kharif', demand: 74 },
      Wheat: { base: 32, season: 'Rabi', demand: 79 },
      Cotton: { base: 73, season: 'Kharif', demand: 81 },
      Sugarcane: { base: 4.0, season: 'Kharif', demand: 90 },
      Chilli: { base: 198, season: 'Rabi', demand: 92 },
      Other: { base: 132, season: 'Kharif', demand: 84 },
    };

    const marketsList = [
      ['Shivamogga APMC', 'Shivamogga', 1.0],
      ['Davangere APMC', 'Davangere', 0.97],
      ['Bengaluru Yeshwanthpur APMC', 'Bengaluru', 1.14],
      ['Hubballi APMC', 'Dharwad', 1.03],
      ['Mysuru Bandipalya APMC', 'Mysuru', 1.06],
      ['Hassan APMC', 'Hassan', 0.98],
      ['Belagavi APMC', 'Belagavi', 1.04],
    ] as const;

    const months = [
      '2026-06-15',
      '2026-07-15',
      '2026-08-15',
      '2026-09-15',
      '2026-10-15',
      '2026-11-15',
    ];

    const insertMarket = db.prepare(
      `INSERT INTO market_prices (crop_name, market_name, district, state, date, modal_price_per_kg, min_price_per_kg, max_price_per_kg, demand_index, season, is_simulated)
       VALUES (?, ?, ?, 'Karnataka', ?, ?, ?, ?, ?, ?, 1)`
    );

    let mSeed = 1;
    for (const [cropName, info] of Object.entries(cropsBase)) {
      for (const [marketName, district, mult] of marketsList) {
        for (let mi = 0; mi < months.length; mi++) {
          const seasonalWave = Math.sin((mi + mSeed) * 0.85) * 0.12;
          const modal = Number((info.base * mult * (1 + seasonalWave)).toFixed(2));
          const minP = Number((modal * 0.88).toFixed(2));
          const maxP = Number((modal * 1.14).toFixed(2));
          const demand = Math.min(99, Math.max(55, Math.round(info.demand + seasonalWave * 35)));
          insertMarket.run(cropName, marketName, district, months[mi], modal, minP, maxP, demand, info.season);
          mSeed++;
        }
      }
    }

    // 9. Seed Notifications & Admin Logs
    db.prepare(
      `INSERT INTO notifications (user_id, title, message, type, related_id) VALUES (?, ?, ?, ?, ?)`
    ).run(
      farmerIds[0],
      'New Competitive Bid on Tomato Lot',
      'Cauvery Fresh Foods placed a ₹30.50/kg bid (₹15,250 total) on your 500 kg Hybrid Nati Tomato listing.',
      'bid',
      productIds[0]
    );
    db.prepare(
      `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details) VALUES (?, 'SEED_INITIALIZED', 'system', 0, 'Initial demonstration dataset loaded for JNNCE Shivamogga project.')`
    ).run(adminId);
  });

  seedAll();
  marketModel.train(db);
}
