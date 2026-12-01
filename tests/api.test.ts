import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'os';
import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import { createAppServer } from '../server/app.ts';
import { closeDb, getDb, initializeSchema } from '../server/db.ts';

process.env.NODE_ENV = 'test';
process.env.TWILIO_ACCOUNT_SID = 'AC00000000000000000000000000000000';
process.env.TWILIO_AUTH_TOKEN = 'test-auth-token';
process.env.TWILIO_VERIFY_SERVICE_SID = 'VA00000000000000000000000000000000';

const tmpDbPath = path.join(os.tmpdir(), `agriconnect_test_${Date.now()}.db`);
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url.includes('/Verifications')) {
    return new Response(JSON.stringify({ status: 'pending' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (url.includes('/VerificationCheck')) {
    const params = new URLSearchParams(init?.body as string);
    return new Response(JSON.stringify({ status: params.get('Code') === '123456' ? 'approved' : 'pending' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return originalFetch(input, init);
}) as typeof fetch;

test('equipment order status migration preserves existing orders', () => {
  const migrationDb = new Database(':memory:');
  migrationDb.pragma('foreign_keys = ON');
  migrationDb.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY);
    INSERT INTO users (id) VALUES (1);
    CREATE TABLE equipment_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_number TEXT NOT NULL UNIQUE,
      total_mrp REAL NOT NULL,
      points_used INTEGER NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      final_paid REAL NOT NULL,
      payment_method TEXT NOT NULL,
      order_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (order_status IN ('confirmed', 'packed', 'shipped', 'delivered')),
      delivery_address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO equipment_orders (user_id, order_number, total_mrp, final_paid, payment_method, delivery_address, items_json)
    VALUES (1, 'EQ-LEGACY', 100, 100, 'Prepaid Wallet', 'Shivamogga, Karnataka', '[]');
  `);

  try {
    initializeSchema(migrationDb);
    assert.equal(
      (migrationDb.prepare('SELECT order_number FROM equipment_orders WHERE id = 1').get() as { order_number: string })
        .order_number,
      'EQ-LEGACY'
    );
    migrationDb.prepare("UPDATE equipment_orders SET order_status = 'cancelled' WHERE id = 1").run();
    assert.equal(
      (migrationDb.prepare('SELECT order_status FROM equipment_orders WHERE id = 1').get() as { order_status: string })
        .order_status,
      'cancelled'
    );
  } finally {
    migrationDb.close();
  }
});

let baseUrl = '';
let serverInstance: any;

test.before(async () => {
  const { server } = createAppServer({ enableSockets: false, dbPath: tmpDbPath });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      serverInstance = server;
      resolve();
    });
  });
});

test.after(async () => {
  if (serverInstance) {
    await new Promise<void>((resolve) => serverInstance.close(() => resolve()));
  }
  closeDb();
  globalThis.fetch = originalFetch;
  if (fs.existsSync(tmpDbPath)) fs.unlinkSync(tmpDbPath);
});

async function jsonReq(endpoint: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${endpoint}`, { ...options, headers });
  const body = await res.json();
  return { status: res.status, body };
}

test('End-to-End AgriConnect AI Functional Suite', async (t) => {
  let farmerToken = '';
  let buyer1Token = '';
  let buyer2Token = '';
  let adminToken = '';
  let tomatoListingId = 0;
  let winningBidId = 0;

  await t.test('1. Free Farmer Registration & Welcome Reward Points', async () => {
    const sentOtp = await jsonReq('/api/auth/register/otp', {
      method: 'POST',
      body: JSON.stringify({ mobile: '9845098450' }),
    });
    assert.equal(sentOtp.status, 200);
    assert.equal(sentOtp.body.developmentOtp, undefined);

    const missingOtp = await jsonReq('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Farmer Kiran',
        email: 'kiran.farmer@example.com',
        password: 'Password123',
        role: 'farmer',
        mobile: '9845098450',
        location: 'Sagara, Shivamogga',
      }),
    });
    assert.equal(missingOtp.status, 400);

    const res = await jsonReq('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Farmer Kiran',
        email: 'kiran.farmer@example.com',
        password: 'Password123',
        role: 'farmer',
        mobile: '9845098450',
        otp: '123456',
        location: 'Sagara, Shivamogga',
        district: 'Shivamogga',
        preferred_language: 'kn',
        farm_size_acres: 5.0,
        primary_crops: 'Tomato, Paddy',
      }),
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, 'farmer');
    farmerToken = res.body.token;
  });

  await t.test('2. Buyer Registration & Prepaid Sandbox Wallet Creation', async () => {
    const b1 = await jsonReq('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Buyer One',
        email: 'buyer1.test@example.com',
        password: 'Password123',
        role: 'buyer',
        mobile: '9900099001',
        otp: '123456',
        location: 'Bengaluru',
        district: 'Bengaluru',
        company_name: 'Kaveri Fresh Ltd',
      }),
    });
    assert.equal(b1.status, 201);
    buyer1Token = b1.body.token;

    const b2 = await jsonReq('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Buyer Two',
        email: 'buyer2.test@example.com',
        password: 'Password123',
        role: 'buyer',
        mobile: '9900099002',
        otp: '123456',
        location: 'Shivamogga',
        district: 'Shivamogga',
        company_name: 'Malnad Wholesale Co',
      }),
    });
    assert.equal(b2.status, 201);
    buyer2Token = b2.body.token;
  });

  await t.test('2a. Optional email with development OTP and mobile sign-in', async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    const originalTwilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const originalTwilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
    const originalTwilioVerifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID;

    try {
      process.env.NODE_ENV = 'development';
      delete process.env.TWILIO_ACCOUNT_SID;
      delete process.env.TWILIO_AUTH_TOKEN;
      delete process.env.TWILIO_VERIFY_SERVICE_SID;

      const sent = await jsonReq('/api/auth/register/otp', {
        method: 'POST',
        body: JSON.stringify({ mobile: '9988877665' }),
      });
      assert.equal(sent.status, 200);
      assert.match(sent.body.developmentOtp, /^\d{6}$/);

      const created = await jsonReq('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Mobile Only Farmer',
          password: 'Password123',
          role: 'farmer',
          mobile: '9988877665',
          otp: sent.body.developmentOtp,
          location: 'Mandya, Karnataka',
          district: 'Mandya',
          state: 'Karnataka',
        }),
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.user.email, null);

      const login = await jsonReq('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: '9988877665', password: 'Password123' }),
      });
      assert.equal(login.status, 200);
      assert.equal(login.body.user.email, null);
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
      if (originalTwilioAccountSid === undefined) delete process.env.TWILIO_ACCOUNT_SID;
      else process.env.TWILIO_ACCOUNT_SID = originalTwilioAccountSid;
      if (originalTwilioAuthToken === undefined) delete process.env.TWILIO_AUTH_TOKEN;
      else process.env.TWILIO_AUTH_TOKEN = originalTwilioAuthToken;
      if (originalTwilioVerifyServiceSid === undefined) delete process.env.TWILIO_VERIFY_SERVICE_SID;
      else process.env.TWILIO_VERIFY_SERVICE_SID = originalTwilioVerifyServiceSid;
    }
  });

  await t.test('3. Authentication & Role-Based Authorization (RBAC)', async () => {
    const adminLogin = await jsonReq('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@agriconnect.in', password: process.env.DEMO_SEED_PASSWORD || 'AgriDemo@2026' }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;

    // Farmer must be blocked from Admin console
    const forbiddenAdmin = await jsonReq('/api/admin/overview', {}, farmerToken);
    assert.equal(forbiddenAdmin.status, 403);

    // Buyer must be blocked from creating crop listings
    const forbiddenListing = await jsonReq(
      '/api/products',
      {
        method: 'POST',
        body: JSON.stringify({
          crop_name: 'Tomato',
          quantity_kg: 100,
          harvest_date: '2026-11-30',
          location: 'Test',
          expected_price_per_kg: 30,
          min_price_per_kg: 25,
        }),
      },
      buyer1Token
    );
    assert.equal(forbiddenListing.status, 403);
  });

  await t.test('4. Farmer Creates 500 kg Tomato Listing & Product Search', async () => {
    const created = await jsonReq(
      '/api/products',
      {
        method: 'POST',
        body: JSON.stringify({
          crop_name: 'Tomato',
          category: 'Vegetables',
          variety: 'Hybrid Nati Test',
          quantity_kg: 500,
          quality_grade: 'Grade A',
          harvest_date: '2026-11-30',
          location: 'Sagara, Shivamogga',
          district: 'Shivamogga',
          expected_price_per_kg: 35,
          min_price_per_kg: 28,
          description: 'Freshly harvested morning crates ready for pickup.',
        }),
      },
      farmerToken
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.product.quantity_kg, 500);
    tomatoListingId = created.body.product.id;

    const search = await jsonReq('/api/products?crop=Tomato&district=Shivamogga');
    assert.equal(search.status, 200);
    assert.ok(search.body.products.some((p: any) => p.id === tomatoListingId));
  });

  await t.test('5. Competitive Bidding, Bid Validation & Acceptance Workflow', async () => {
    // Below minimum acceptable price must fail
    const tooLow = await jsonReq(
      '/api/bids',
      {
        method: 'POST',
        body: JSON.stringify({ product_id: tomatoListingId, amount_per_kg: 20 }),
      },
      buyer1Token
    );
    assert.equal(tooLow.status, 400);

    // Buyer 1 places valid ₹30/kg bid (₹15,000)
    const bid1 = await jsonReq(
      '/api/bids',
      {
        method: 'POST',
        body: JSON.stringify({ product_id: tomatoListingId, amount_per_kg: 30 }),
      },
      buyer1Token
    );
    assert.equal(bid1.status, 201);

    // Buyer 2 cannot match ₹30/kg; must exceed current highest bid
    const equalBid = await jsonReq(
      '/api/bids',
      {
        method: 'POST',
        body: JSON.stringify({ product_id: tomatoListingId, amount_per_kg: 30 }),
      },
      buyer2Token
    );
    assert.equal(equalBid.status, 400);

    // Buyer 2 raises bid to ₹34/kg (₹17,000)
    const bid2 = await jsonReq(
      '/api/bids',
      {
        method: 'POST',
        body: JSON.stringify({ product_id: tomatoListingId, amount_per_kg: 34 }),
      },
      buyer2Token
    );
    assert.equal(bid2.status, 201);
    winningBidId = bid2.body.bid.id;

    // Farmer accepts Buyer 2's bid -> closes listing, settles wallet, awards reward points
    const accepted = await jsonReq(`/api/bids/${winningBidId}/accept`, { method: 'POST' }, farmerToken);
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.transaction.total_amount, 17000);
    assert.equal(accepted.body.rewardResult.awarded, true);

    // Duplicate acceptance must be blocked
    const dupAccept = await jsonReq(`/api/bids/${winningBidId}/accept`, { method: 'POST' }, farmerToken);
    assert.equal(dupAccept.status, 409);

    // Closed listing must block further bids
    const closedBid = await jsonReq(
      '/api/bids',
      {
        method: 'POST',
        body: JSON.stringify({ product_id: tomatoListingId, amount_per_kg: 40 }),
      },
      buyer1Token
    );
    assert.equal(closedBid.status, 400);
  });

  await t.test('6. Buyer Prepaid Wallet Operations & Atomic Balance Check', async () => {
    const w2Before = await jsonReq('/api/wallet', {}, buyer2Token);
    assert.equal(w2Before.status, 200);
    // Initial ₹50,000 - ₹17,000 settled = ₹33,000
    assert.equal(w2Before.body.wallet.balance, 33000);

    const dep = await jsonReq(
      '/api/wallet/deposit',
      { method: 'POST', body: JSON.stringify({ amount: 12000, method: 'UPI Sandbox' }) },
      buyer2Token
    );
    assert.equal(dep.status, 200);
    assert.equal(dep.body.balance, 45000);
    const walletNotifications = getDb()
      .prepare("SELECT title, message FROM notifications WHERE user_id = ? AND type = 'wallet'")
      .all(w2Before.body.wallet.user_id) as Array<{ title: string; message: string }>;
    assert.ok(walletNotifications.some((notification) => notification.title.includes('payment deducted')));
    assert.ok(walletNotifications.some((notification) => notification.title.includes('Wallet credited')));
    assert.ok(walletNotifications.some((notification) => notification.message.includes('added to your wallet')));
  });

  await t.test('7. Farmer Rewards & Equipment Order Checkout', async () => {
    const rew = await jsonReq('/api/rewards', {}, farmerToken);
    assert.equal(rew.status, 200);
    // Reg (100) + Profile (150) + Listing (75) + Accuracy (50) + Tx (250) = 625 pts
    assert.equal(rew.body.account.points_balance, 625);

    const walletBeforeOrder = await jsonReq('/api/wallet', {}, buyer1Token);
    const stockBeforeOrder = (
      getDb().prepare('SELECT stock FROM equipment_products WHERE id = 3').get() as { stock: number }
    ).stock;
    const buyerOrder = await jsonReq(
      '/api/equipment/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [{ equipmentId: 3, quantity: 1 }],
          paymentMethod: 'Simulated UPI / COD',
          deliveryAddress: 'Bengaluru, Karnataka',
        }),
      },
      buyer1Token
    );
    assert.equal(buyerOrder.status, 201);
    assert.equal(buyerOrder.body.order.payment_method, 'Prepaid Wallet');
    assert.equal(buyerOrder.body.walletBalance, walletBeforeOrder.body.wallet.balance - buyerOrder.body.order.final_paid);
    const walletAfterOrder = await jsonReq('/api/wallet', {}, buyer1Token);
    assert.equal(walletAfterOrder.body.wallet.balance, buyerOrder.body.walletBalance);
    assert.ok(
      walletAfterOrder.body.transactions.some(
        (transaction: any) =>
          transaction.type === 'equipment_purchase' && transaction.amount === buyerOrder.body.order.final_paid
      )
    );
    const purchaseNotification = getDb()
      .prepare("SELECT title, message FROM notifications WHERE user_id = ? AND type = 'wallet' AND title LIKE ?")
      .get(walletBeforeOrder.body.wallet.user_id, 'Wallet payment deducted:%') as { title: string; message: string };
    assert.ok(purchaseNotification.message.includes(buyerOrder.body.order.order_number));

    const notOwnerCancel = await jsonReq(
      `/api/equipment/orders/${buyerOrder.body.order.id}/cancel`,
      { method: 'POST' },
      buyer2Token
    );
    assert.equal(notOwnerCancel.status, 404);

    const buyerCancel = await jsonReq(
      `/api/equipment/orders/${buyerOrder.body.order.id}/cancel`,
      { method: 'POST' },
      buyer1Token
    );
    assert.equal(buyerCancel.status, 200);
    assert.equal(buyerCancel.body.walletBalance, walletBeforeOrder.body.wallet.balance);
    assert.equal(buyerCancel.body.order.order_status, 'cancelled');
    assert.equal(
      (getDb().prepare('SELECT stock FROM equipment_products WHERE id = 3').get() as { stock: number }).stock,
      stockBeforeOrder
    );
    const walletAfterRefund = await jsonReq('/api/wallet', {}, buyer1Token);
    assert.equal(walletAfterRefund.body.wallet.balance, walletBeforeOrder.body.wallet.balance);
    assert.ok(
      walletAfterRefund.body.transactions.some(
        (transaction: any) =>
          transaction.type === 'refund' && transaction.reference_id === `EQ-REFUND-${buyerOrder.body.order.order_number}`
      )
    );
    const refundNotification = getDb()
      .prepare('SELECT title, message FROM notifications WHERE user_id = ? AND title LIKE ? ORDER BY id DESC LIMIT 1')
      .get(walletBeforeOrder.body.wallet.user_id, 'Wallet refund credited:%') as { title: string; message: string };
    assert.match(refundNotification.message, /refunded to your wallet/);

    const repeatedCancel = await jsonReq(
      `/api/equipment/orders/${buyerOrder.body.order.id}/cancel`,
      { method: 'POST' },
      buyer1Token
    );
    assert.equal(repeatedCancel.status, 409);

    const order = await jsonReq(
      '/api/equipment/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [{ equipmentId: 3, quantity: 1 }],
          pointsToRedeem: 100,
          paymentMethod: 'Simulated UPI / COD',
          deliveryAddress: 'Sagara Road, Shivamogga',
        }),
      },
      farmerToken
    );
    assert.equal(order.status, 201);
    assert.equal(order.body.order.points_used, 100);

    const rewardsAfterCheckout = await jsonReq('/api/rewards', {}, farmerToken);
    assert.equal(rewardsAfterCheckout.body.account.points_balance, 525);
    const farmerCancel = await jsonReq(
      `/api/equipment/orders/${order.body.order.id}/cancel`,
      { method: 'POST' },
      farmerToken
    );
    assert.equal(farmerCancel.status, 200);
    assert.equal(farmerCancel.body.order.order_status, 'cancelled');
    const rewardsAfterCancel = await jsonReq('/api/rewards', {}, farmerToken);
    assert.equal(rewardsAfterCancel.body.account.points_balance, 625);

    const secondOrder = await jsonReq(
      '/api/equipment/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [{ equipmentId: 3, quantity: 1 }],
          paymentMethod: 'Simulated UPI / COD',
          deliveryAddress: 'Sagara Road, Shivamogga',
        }),
      },
      farmerToken
    );
    assert.equal(secondOrder.status, 201);
    assert.notEqual(secondOrder.body.order.order_number, order.body.order.order_number);
    getDb()
      .prepare("UPDATE equipment_orders SET order_status = 'packed' WHERE id = ?")
      .run(secondOrder.body.order.id);
    const packedOrderCancel = await jsonReq(
      `/api/equipment/orders/${secondOrder.body.order.id}/cancel`,
      { method: 'POST' },
      farmerToken
    );
    assert.equal(packedOrderCancel.status, 409);

    const farmerOrders = await jsonReq('/api/equipment/orders/my', {}, farmerToken);
    assert.equal(farmerOrders.status, 200);
    assert.equal(farmerOrders.body.orders.length, 2);
    assert.ok(farmerOrders.body.orders.every((userOrder: any) => userOrder.customer_name === 'Test Farmer Kiran'));
    assert.ok(farmerOrders.body.orders.every((userOrder: any) => userOrder.items[0].id === 3));
    assert.ok(farmerOrders.body.orders.every((userOrder: any) => userOrder.items[0].name));
    assert.ok(farmerOrders.body.orders.every((userOrder: any) => userOrder.items[0].description));
    assert.ok(
      farmerOrders.body.orders.every((userOrder: any) =>
        userOrder.order_status === 'cancelled'
          ? userOrder.payment_status === 'Points restored'
          : userOrder.payment_status === 'Not separately tracked'
      )
    );

    const otherBuyerOrders = await jsonReq('/api/equipment/orders/my', {}, buyer1Token);
    assert.equal(otherBuyerOrders.status, 200);
    assert.equal(otherBuyerOrders.body.orders.length, 1);
    assert.equal(otherBuyerOrders.body.orders[0].payment_method, 'Prepaid Wallet');
    assert.equal(otherBuyerOrders.body.orders[0].payment_status, 'Refunded to wallet');
  });

  await t.test('8. AgriBot AI Assistant & ML Price Predictor', async () => {
    const bot = await jsonReq(
      '/api/agribot/chat',
      {
        method: 'POST',
        body: JSON.stringify({
          query: 'I have 500 kg of tomatoes. Where can I get a better price?',
          language: 'en',
          modePreference: 'simulated',
        }),
      },
      farmerToken
    );
    assert.equal(bot.status, 200);
    assert.equal(bot.body.detectedCrop, 'Tomato');
    assert.ok(bot.body.recommendations.length > 0);

    const ml = await jsonReq('/api/analytics/predict', {
      method: 'POST',
      body: JSON.stringify({ crop: 'Tomato', market: 'Shivamogga APMC', month: 12, season: 'Rabi', demandIndex: 85 }),
    });
    assert.equal(ml.status, 200);
    assert.ok(ml.body.prediction.predictedPricePerKg > 0);
  });

  await t.test('9. Admin Dashboard Monitoring & Rule Management', async () => {
    const overview = await jsonReq('/api/admin/overview', {}, adminToken);
    assert.equal(overview.status, 200);
    assert.ok(overview.body.kpis.totalFarmers >= 11);
    assert.ok(overview.body.kpis.completedTransactions >= 3);
  });
});
