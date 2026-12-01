import { Router, type NextFunction, type Request, type Response } from 'express';
import { getDb } from '../db.ts';
import {
  authenticate,
  hashPassword,
  verifyPassword,
  signToken,
  rateLimit,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { awardFarmerPoints } from '../services/rewards.ts';
import { createNotification } from '../services/notifications.ts';
import { SCHEDULED_LANGUAGES } from '../services/agribot.ts';
import {
  normalizePhoneNumber,
  OtpServiceError,
  sendRegistrationOtp,
  verifyRegistrationOtp,
} from '../services/twilioVerify.ts';

const router = Router();

function findUserByMobile(db: ReturnType<typeof getDb>, mobile: string): unknown {
  const indianLocalNumber = mobile.startsWith('+91') ? mobile.slice(3) : mobile;
  return db
    .prepare('SELECT id FROM users WHERE mobile = ? OR mobile = ?')
    .get(mobile, indianLocalNumber);
}

router.post('/register/otp', rateLimit(5, 10 * 60_000), (req, res, next) => {
  sendOtp(req, res, next).catch(next);
});

async function sendOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
  const mobile = normalizePhoneNumber(req.body?.mobile);
  if (!mobile) {
    res.status(400).json({ error: 'Enter a valid mobile number. Use 10 digits for an Indian number or E.164 format.' });
    return;
  }

  const existing = findUserByMobile(getDb(), mobile);
  if (existing) {
    res.status(409).json({ error: 'An account with this mobile number already exists.' });
    return;
  }

  try {
    const developmentOtp = await sendRegistrationOtp(mobile);
    res.json({
      message: 'A verification code has been sent to your mobile number.',
      ...(developmentOtp ? { developmentOtp } : {}),
    });
  } catch (error) {
    if (error instanceof OtpServiceError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    next(error);
  }
}

// Register (Farmers register strictly free; Buyers get prepaid sandbox wallet)
router.post('/register', rateLimit(20, 60_000), (req, res, next) => {
  registerUser(req, res).catch(next);
});

async function registerUser(req: Request, res: Response): Promise<void> {
  const db = getDb();
  const {
    name,
    email,
    password,
    role,
    mobile,
    otp,
    location,
    district = 'Shivamogga',
    state = 'Karnataka',
    preferred_language = 'en',
    // Optional farmer fields
    farm_size_acres = 3.0,
    primary_crops = 'Tomato, Rice',
    soil_type = 'Red Loamy',
    irrigation_type = 'Drip Irrigation',
    // Optional buyer fields
    company_name = '',
    business_type = 'Wholesale Buyer',
    gst_number = '',
  } = req.body || {};

  if (!name || !password || !role || !mobile || !location) {
    res.status(400).json({ error: 'Name, password, role, mobile, and location are required.' });
    return;
  }

  const normalizedMobile = normalizePhoneNumber(mobile);
  if (!normalizedMobile) {
    res.status(400).json({ error: 'Enter a valid mobile number. Use 10 digits for an Indian number or E.164 format.' });
    return;
  }
  if (typeof otp !== 'string' || !/^\d{4,10}$/.test(otp)) {
    res.status(400).json({ error: 'Enter the verification code sent to your mobile number.' });
    return;
  }

  if (!['farmer', 'buyer'].includes(role)) {
    res.status(400).json({ error: 'Public registration is permitted only for farmer or buyer roles.' });
    return;
  }

  if (String(password).length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    res.status(400).json({ error: 'Enter a valid email address or leave it blank.' });
    return;
  }

  if (normalizedEmail) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
  }

  const existingMobile = findUserByMobile(db, normalizedMobile);
  if (existingMobile) {
    res.status(409).json({ error: 'An account with this mobile number already exists.' });
    return;
  }

  // Keep the legacy NOT NULL email column while exposing email-less accounts as null.
  const accountEmail =
    normalizedEmail || `${normalizedMobile.replace(/\D/g, '')}@mobile.agriconnect.invalid`;
  const isMobileVerified = await verifyRegistrationOtp(normalizedMobile, otp);
  if (!isMobileVerified) {
    res.status(400).json({ error: 'The verification code is invalid or expired.' });
    return;
  }

  const lang = SCHEDULED_LANGUAGES[preferred_language] ? preferred_language : 'en';
  const passwordHash = hashPassword(String(password));

  const createTx = db.transaction(() => {
    const userId = Number(
      db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, mobile, location, district, state, preferred_language, is_verified, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`
        )
        .run(
          String(name).trim(),
          accountEmail,
          passwordHash,
          role,
          normalizedMobile,
          String(location).trim(),
          String(district).trim(),
          String(state).trim(),
          lang
        ).lastInsertRowid
    );

    if (role === 'farmer') {
      db.prepare(
        `INSERT INTO farmer_profiles (user_id, farm_size_acres, primary_crops, soil_type, irrigation_type, kyc_status)
         VALUES (?, ?, ?, ?, ?, 'verified')`
      ).run(userId, Number(farm_size_acres) || 3.0, String(primary_crops), String(soil_type), String(irrigation_type));

      // Zero registration fee — award welcome loyalty points
      awardFarmerPoints(db, userId, 'registration_completed', `reg_${userId}`, 'Free Farmer Registration Bonus');
      if (farm_size_acres && primary_crops) {
        awardFarmerPoints(db, userId, 'profile_completed', `prof_${userId}`, 'Farm Profile Completion Bonus');
      }
    } else {
      db.prepare(
        `INSERT INTO buyer_profiles (user_id, company_name, business_type, gst_number, kyc_status)
         VALUES (?, ?, ?, ?, 'verified')`
      ).run(userId, String(company_name || name).trim(), String(business_type), String(gst_number));

      // Create prepaid wallet with ₹50,000 initial sandbox demonstration balance
      const walletId = Number(
        db.prepare(`INSERT INTO wallets (user_id, balance, currency) VALUES (?, 50000, 'INR')`).run(userId)
          .lastInsertRowid
      );
      db.prepare(
        `INSERT INTO wallet_transactions (wallet_id, user_id, type, amount, reference_id, description, status, balance_after)
         VALUES (?, ?, 'deposit', 50000, ?, 'Welcome demonstration wallet credit (Simulated)', 'completed', 50000)`
      ).run(walletId, userId, `WELCOME-${userId}`);
      createNotification(db, {
        userId,
        title: 'Welcome wallet credit: ₹50,000',
        message: '₹50,000 demonstration funds have been added to your prepaid wallet.',
        type: 'wallet',
      });
    }

    return userId;
  });

  const userId = createTx();
  const user = db
    .prepare(
      `SELECT id, name,
              CASE WHEN email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE email END AS email,
              role, mobile, location, district, state, preferred_language, is_verified
       FROM users WHERE id = ?`
    )
    .get(userId) as any;

  const token = signToken({
    id: user.id,
    email: user.email ?? '',
    name: user.name,
    role: user.role,
    preferred_language: user.preferred_language,
  });

  res.status(201).json({
    token,
    user,
    message:
      role === 'farmer'
        ? 'Mobile verified. Free farmer account created! You earned welcome reward points.'
        : 'Mobile verified. Buyer account created with a ₹50,000 simulated prepaid wallet.',
  });
}

// Login
router.post('/login', rateLimit(30, 60_000), (req, res) => {
  const db = getDb();
  const { password } = req.body || {};
  const identifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();

  if (!identifier || !password) {
    res.status(400).json({ error: 'Email or mobile number and password are required.' });
    return;
  }

  const row = identifier.includes('@')
    ? (db.prepare('SELECT * FROM users WHERE email = ?').get(identifier.toLowerCase()) as any)
    : (() => {
        const mobile = normalizePhoneNumber(identifier);
        if (!mobile) return undefined;
        const localNumber = mobile.startsWith('+91') ? mobile.slice(3) : mobile;
        return db
          .prepare('SELECT * FROM users WHERE mobile = ? OR mobile = ?')
          .get(mobile, localNumber) as any;
      })();

  if (!row || !verifyPassword(String(password), row.password_hash)) {
    res.status(401).json({ error: 'Invalid email/mobile number or password.' });
    return;
  }

  if (!row.is_active) {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const token = signToken({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    preferred_language: row.preferred_language,
  });

  const { password_hash: _, ...safeUser } = row;
  if (String(safeUser.email).endsWith('@mobile.agriconnect.invalid')) {
    safeUser.email = null;
  }
  res.json({ token, user: safeUser });
});

// Current authenticated profile
router.get('/me', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, name,
              CASE WHEN email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE email END AS email,
              role, mobile, location, district, state, latitude, longitude, preferred_language, is_verified, created_at
       FROM users WHERE id = ?`
    )
    .get(req.user!.id) as any;

  let profile = null;
  let extra: Record<string, unknown> = {};

  if (user.role === 'farmer') {
    profile = db.prepare('SELECT * FROM farmer_profiles WHERE user_id = ?').get(user.id);
    const reward = db.prepare('SELECT * FROM rewards WHERE farmer_id = ?').get(user.id);
    extra = { reward };
  } else if (user.role === 'buyer') {
    profile = db.prepare('SELECT * FROM buyer_profiles WHERE user_id = ?').get(user.id);
    const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(user.id);
    extra = { wallet };
  }

  res.json({ user, profile, ...extra });
});

// Update profile & preferred language
router.put('/profile', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { name, mobile, location, district, preferred_language, farm_size_acres, primary_crops, soil_type, irrigation_type, company_name, business_type } =
    req.body || {};

  const lang = preferred_language && SCHEDULED_LANGUAGES[preferred_language] ? preferred_language : undefined;

  db.prepare(
    `UPDATE users
     SET name = COALESCE(?, name),
         mobile = COALESCE(?, mobile),
         location = COALESCE(?, location),
         district = COALESCE(?, district),
         preferred_language = COALESCE(?, preferred_language)
     WHERE id = ?`
  ).run(name ?? null, mobile ?? null, location ?? null, district ?? null, lang ?? null, req.user!.id);

  if (req.user!.role === 'farmer') {
    db.prepare(
      `UPDATE farmer_profiles
       SET farm_size_acres = COALESCE(?, farm_size_acres),
           primary_crops = COALESCE(?, primary_crops),
           soil_type = COALESCE(?, soil_type),
           irrigation_type = COALESCE(?, irrigation_type)
       WHERE user_id = ?`
    ).run(farm_size_acres ?? null, primary_crops ?? null, soil_type ?? null, irrigation_type ?? null, req.user!.id);
    awardFarmerPoints(db, req.user!.id, 'profile_completed', `prof_${req.user!.id}`, 'Completed farm profile');
  } else if (req.user!.role === 'buyer') {
    db.prepare(
      `UPDATE buyer_profiles
       SET company_name = COALESCE(?, company_name),
           business_type = COALESCE(?, business_type)
       WHERE user_id = ?`
    ).run(company_name ?? null, business_type ?? null, req.user!.id);
  }

  const updated = db
    .prepare(
      `SELECT id, name,
              CASE WHEN email LIKE '%@mobile.agriconnect.invalid' THEN NULL ELSE email END AS email,
              role, mobile, location, district, state, preferred_language, is_verified
       FROM users WHERE id = ?`
    )
    .get(req.user!.id);
  res.json({ user: updated });
});

// Notifications feed for authenticated user
router.get('/notifications', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ notifications: rows });
});

router.post('/notifications/read-all', authenticate, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

export default router;
