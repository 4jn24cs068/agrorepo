import { GoogleGenAI } from '@google/genai';
import type Database from 'better-sqlite3';
import { marketModel } from '../ml/pricePredictor.ts';

export const SCHEDULED_LANGUAGES: Record<string, { name: string; native: string; bcp47: string }> = {
  en: { name: 'English', native: 'English', bcp47: 'en-IN' },
  kn: { name: 'Kannada', native: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  hi: { name: 'Hindi', native: 'हिन्दी', bcp47: 'hi-IN' },
  as: { name: 'Assamese', native: 'অসমীয়া', bcp47: 'as-IN' },
  bn: { name: 'Bengali', native: 'বাংলা', bcp47: 'bn-IN' },
  brx: { name: 'Bodo', native: 'बर’', bcp47: 'hi-IN' },
  doi: { name: 'Dogri', native: 'डोगरी', bcp47: 'hi-IN' },
  gu: { name: 'Gujarati', native: 'ગુજરાતી', bcp47: 'gu-IN' },
  ks: { name: 'Kashmiri', native: 'कॉशुर', bcp47: 'ur-IN' },
  kok: { name: 'Konkani', native: 'कोंकणी', bcp47: 'kok-IN' },
  mai: { name: 'Maithili', native: 'मैथिली', bcp47: 'hi-IN' },
  ml: { name: 'Malayalam', native: 'മലയാളം', bcp47: 'ml-IN' },
  mni: { name: 'Manipuri', native: 'মৈতৈলোন্', bcp47: 'bn-IN' },
  mr: { name: 'Marathi', native: 'मराठी', bcp47: 'mr-IN' },
  ne: { name: 'Nepali', native: 'नेपाली', bcp47: 'ne-NP' },
  or: { name: 'Odia', native: 'ଓଡ଼ିଆ', bcp47: 'or-IN' },
  pa: { name: 'Punjabi', native: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN' },
  sa: { name: 'Sanskrit', native: 'संस्कृतम्', bcp47: 'hi-IN' },
  sat: { name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ', bcp47: 'hi-IN' },
  sd: { name: 'Sindhi', native: 'सिन्धी', bcp47: 'hi-IN' },
  ta: { name: 'Tamil', native: 'தமிழ்', bcp47: 'ta-IN' },
  te: { name: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN' },
  ur: { name: 'Urdu', native: 'اردو', bcp47: 'ur-IN' },
};

const CROPS_LIST = ['Tomato', 'Rice', 'Onion', 'Potato', 'Maize', 'Wheat', 'Cotton', 'Sugarcane', 'Chilli'];

function detectCrop(query: string): string {
  const lower = query.toLowerCase();
  if (lower.includes('tomato') || lower.includes('ಟೊಮ್ಯಾಟೊ') || lower.includes('टमाटर')) return 'Tomato';
  if (lower.includes('rice') || lower.includes('paddy') || lower.includes('ಅಕ್ಕಿ') || lower.includes('ಭತ್ತ') || lower.includes('चावल') || lower.includes('धान')) return 'Rice';
  if (lower.includes('onion') || lower.includes('ಈರುಳ್ಳಿ') || lower.includes('प्याज')) return 'Onion';
  if (lower.includes('potato') || lower.includes('ಆಲೂಗಡ್ಡೆ') || lower.includes('आलू')) return 'Potato';
  if (lower.includes('maize') || lower.includes('corn') || lower.includes('ಮೆಕ್ಕೆಜೋಳ') || lower.includes('मक्का')) return 'Maize';
  if (lower.includes('wheat') || lower.includes('ಗೋಧಿ') || lower.includes('गेहूं')) return 'Wheat';
  if (lower.includes('cotton') || lower.includes('ಹತ್ತಿ') || lower.includes('कपास')) return 'Cotton';
  if (lower.includes('sugarcane') || lower.includes('ಕಬ್ಬು') || lower.includes('गन्ना')) return 'Sugarcane';
  if (lower.includes('chilli') || lower.includes('ಮೆಣಸಿನಕಾಯಿ') || lower.includes('मिर्च')) return 'Chilli';
  return 'Tomato';
}

function detectQuantity(query: string): number {
  const match = query.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilogram|kilo|ಕ್ವಿಂಟಾಲ್|ಕೆಜಿ|किलो)/i);
  if (match) return Number(match[1]);
  const numMatch = query.match(/\b(\d{2,5})\b/);
  return numMatch ? Number(numMatch[1]) : 500;
}

export interface AgriBotReply {
  reply: string;
  sourceMode: 'gemini' | 'simulated_engine';
  detectedCrop: string;
  language: string;
  recommendations: Array<{
    marketName: string;
    district: string;
    latestObservedPrice: number;
    predictedPricePerKg: number;
    netEstimatedRevenue: number;
    distanceKm: number;
  }>;
  disclaimer: string;
}

export async function runAgriBot(
  db: Database.Database,
  params: {
    userId?: number;
    query: string;
    language?: string;
    modePreference?: 'auto' | 'simulated';
  }
): Promise<AgriBotReply> {
  const langCode = params.language && SCHEDULED_LANGUAGES[params.language] ? params.language : 'en';
  const langInfo = SCHEDULED_LANGUAGES[langCode];
  const detectedCrop = detectCrop(params.query);
  const qtyKg = detectQuantity(params.query);

  let userContext = {
    name: 'Guest Farmer',
    role: 'farmer',
    district: 'Shivamogga',
    lat: 13.9299,
    lng: 75.5681,
    pointsBalance: 0,
    activeListings: [] as Array<{ id: number; crop_name: string; quantity_kg: number; expected_price_per_kg: number; current_highest_bid: number; status: string }>,
    topBids: [] as Array<{ crop_name: string; amount_per_kg: number; buyer_name: string; company_name: string }>,
  };

  if (params.userId) {
    const u = db.prepare('SELECT id, name, role, district, latitude, longitude FROM users WHERE id = ?').get(params.userId) as
      | { id: number; name: string; role: string; district: string; latitude: number; longitude: number }
      | undefined;
    if (u) {
      userContext.name = u.name;
      userContext.role = u.role;
      userContext.district = u.district;
      userContext.lat = u.latitude;
      userContext.lng = u.longitude;

      const rew = db.prepare('SELECT points_balance FROM rewards WHERE farmer_id = ?').get(u.id) as { points_balance: number } | undefined;
      userContext.pointsBalance = rew?.points_balance ?? 0;

      userContext.activeListings = db
        .prepare(
          `SELECT id, crop_name, quantity_kg, expected_price_per_kg, current_highest_bid, status
           FROM products WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 5`
        )
        .all(u.id) as typeof userContext.activeListings;

      userContext.topBids = db
        .prepare(
          `SELECT p.crop_name, b.amount_per_kg, u2.name as buyer_name, COALESCE(bp.company_name, u2.name) as company_name
           FROM bids b
           JOIN products p ON b.product_id = p.id
           JOIN users u2 ON b.buyer_id = u2.id
           LEFT JOIN buyer_profiles bp ON u2.id = bp.user_id
           WHERE p.farmer_id = ? AND b.status = 'active'
           ORDER BY b.amount_per_kg DESC LIMIT 5`
        )
        .all(u.id) as typeof userContext.topBids;
    }
  }

  const marketRecs = marketModel.recommendBestMarkets(db, detectedCrop, userContext.lat, userContext.lng, qtyKg);
  const top3Markets = marketRecs.slice(0, 3);

  const equipmentOffers = db
    .prepare('SELECT name, price, discount_percent, sponsored_offer_text FROM equipment_products WHERE is_sponsored = 1 LIMIT 3')
    .all() as Array<{ name: string; price: number; discount_percent: number; sponsored_offer_text: string }>;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const hasValidKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey.length > 10);

  if (hasValidKey && params.modePreference !== 'simulated') {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const structuredDbContext = {
      user: {
        name: userContext.name,
        role: userContext.role,
        district: userContext.district,
        rewardPointsBalance: userContext.pointsBalance,
        listings: userContext.activeListings,
        activeIncomingBids: userContext.topBids,
      },
      queriedCrop: detectedCrop,
      queriedQuantityKg: qtyKg,
      databaseHistoricalAndPredictedMarkets: top3Markets.map((m) => ({
        marketName: m.marketName,
        district: m.district,
        distanceKm: m.distanceKm,
        observedDemoPricePerKgINR: m.latestObservedPrice,
        mlPredictedPricePerKgINR: m.predictedPricePerKg,
        demandIndexOutOf100: m.demandIndex,
        estimatedTransportCostINR: m.estimatedTransportCost,
        estimatedNetRevenueINR: m.netEstimatedRevenue,
        note: 'Simulated demonstration mandi records & Random Forest prediction',
      })),
      equipmentSponsoredDemoOffers: equipmentOffers,
    };

    const systemInstruction = `You are AgriBot, the intelligent agricultural marketplace assistant for AgriConnect AI (JNN College of Engineering, Shivamogga).
Respond strictly in ${langInfo.name} (${langInfo.native}) using clear, farmer-friendly language.
Use ONLY the provided structured database context below—never invent live market prices or claim external live mandi feeds.
Clearly distinguish observed demonstration records in the database from ML-predicted demonstration estimates.
Keep your answer concise, actionable, and structured with concrete INR (₹) numbers from the context.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `User Query: ${params.query}\n\nDatabase Context:\n${JSON.stringify(structuredDbContext, null, 2)}`,
      config: {
        systemInstruction,
      },
    });

    const replyText = (response.text ?? '').trim();
    if (!replyText) {
      throw new Error('Gemini returned an empty response.');
    }

    db.prepare(
      `INSERT INTO ai_recommendations (user_id, crop_name, query, recommendation_text, language, source_mode)
       VALUES (?, ?, ?, ?, ?, 'gemini')`
    ).run(params.userId ?? null, detectedCrop, params.query, replyText, langCode);

    return {
      reply: replyText,
      sourceMode: 'gemini',
      detectedCrop,
      language: langCode,
      recommendations: top3Markets,
      disclaimer:
        'Grounded in AgriConnect AI demonstration database records and Random Forest regression forecasts. Not live APMC exchange advice.',
    };
  }

  // Simulated Rule-Based & DB-Grounded Agricultural Engine (when GEMINI_API_KEY is not configured or simulated mode selected)
  const simReply = buildSimulatedResponse(langCode, params.query, detectedCrop, qtyKg, userContext, top3Markets, equipmentOffers);

  db.prepare(
    `INSERT INTO ai_recommendations (user_id, crop_name, query, recommendation_text, language, source_mode)
     VALUES (?, ?, ?, ?, ?, 'simulated_engine')`
  ).run(params.userId ?? null, detectedCrop, params.query, simReply, langCode);

  return {
    reply: simReply,
    sourceMode: 'simulated_engine',
    detectedCrop,
    language: langCode,
    recommendations: top3Markets,
    disclaimer:
      'Generated by Local DB-Grounded Agricultural Rules Engine (Simulated Mode). Market figures reflect demonstration dataset records.',
  };
}

function buildSimulatedResponse(
  lang: string,
  query: string,
  crop: string,
  qtyKg: number,
  user: { name: string; district: string; pointsBalance: number; activeListings: Array<{ crop_name: string; quantity_kg: number; current_highest_bid: number }>; topBids: Array<{ crop_name: string; amount_per_kg: number; company_name: string }> },
  top3: Array<{ marketName: string; district: string; distanceKm: number; latestObservedPrice: number; predictedPricePerKg: number; demandIndex: number; estimatedTransportCost: number; netEstimatedRevenue: number }>,
  offers: Array<{ name: string; price: number; discount_percent: number; sponsored_offer_text: string }>
): string {
  const lower = query.toLowerCase();
  const best = top3[0];
  const second = top3[1];
  const local = top3.find((m) => m.district.toLowerCase() === user.district.toLowerCase()) || top3[2];

  if (lower.includes('reward') || lower.includes('point') || lower.includes('discount') || lower.includes('equipment') || lower.includes('ರಿವಾರ್ಡ್') || lower.includes('अंक')) {
    const offerLines = offers
      .map((o) => `• ${o.name}: ₹${o.price.toLocaleString('en-IN')} (${o.discount_percent}% off — ${o.sponsored_offer_text})`)
      .join('\n');
    if (lang === 'kn') {
      return `ನಮಸ್ಕಾರ ${user.name}! ನಿಮ್ಮ ಪ್ರಸ್ತುತ ರಿವಾರ್ಡ್ ಪಾಯಿಂಟ್‌ಗಳು: ${user.pointsBalance} pts.\n\nನೀವು ಬೆಳೆಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡುವ ಮೂಲಕ (+75 pts) ಮತ್ತು ನೇರ ಹರಾಜು ಮಾರಾಟ ಪೂರ್ಣಗೊಳಿಸುವ ಮೂಲಕ (+250 pts) ಪಾಯಿಂಟ್‌ಗಳನ್ನು ಗಳಿಸಬಹುದು. ಉಪಕರಣ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಸಿಮ್ಯುಲೇಟೆಡ್ ರಿಯಾಯಿತಿ ಕೊಡುಗೆಗಳು:\n${offerLines}`;
    }
    if (lang === 'hi') {
      return `नमस्ते ${user.name}! आपका वर्तमान रिवॉर्ड बैलेंस: ${user.pointsBalance} अंक।\n\nआप फसल सूचीबद्ध करके (+75 अंक) और लाइव बोली बिक्री पूरी करके (+250 अंक) अधिक अंक अर्जित कर सकते हैं। कृषि उपकरण स्टोर में सक्रिय सिम्युलेटेड ऑफर:\n${offerLines}`;
    }
    return `Hello ${user.name}! Your current loyalty balance is ${user.pointsBalance} reward points (platform credits, not cash loans).\n\nHow to earn more: +75 pts per crop listing and +250 pts per completed live-bidding sale.\nActive Equipment Store Simulated Offers:\n${offerLines}`;
  }

  if (lower.includes('bid') || lower.includes('offer') || lower.includes('ಬಿಡ್') || lower.includes('बोली')) {
    if (user.topBids.length > 0) {
      const bidList = user.topBids
        .map((b) => `• ${b.crop_name}: ₹${b.amount_per_kg}/kg from ${b.company_name}`)
        .join('\n');
      return `Active Competitive Bids for ${user.name}:\n${bidList}\n\nTip: Compare the highest active bid against ${best.marketName}'s demonstration modal price (₹${best.latestObservedPrice}/kg) before accepting in Live Bidding.`;
    }
  }

  if (lang === 'kn') {
    return `ನಮಸ್ಕಾರ ${user.name} (${user.district})!\n\n${qtyKg} ಕೆಜಿ ${crop} ಮಾರಾಟಕ್ಕಾಗಿ ಡೇಟಾಬೇಸ್ ಮತ್ತು ML ಮಾರುಕಟ್ಟೆ ವಿಶ್ಲೇಷಣೆ:\n\n1. ಅತ್ಯುತ್ತಮ ನಿವ್ವಳ ಆದಾಯ: ${best.marketName} (${best.distanceKm} ಕಿ.ಮೀ)\n   • ದಾಖಲಾದ ದರ (ಡೆಮೊ): ₹${best.latestObservedPrice}/ಕೆಜಿ | ML ಅಂದಾಜು: ₹${best.predictedPricePerKg}/ಕೆಜಿ\n   • ಸಾರಿಗೆ ವೆಚ್ಚದ ನಂತರ ಅಂದಾಜು ನಿವ್ವಳ ಆದಾಯ: ₹${best.netEstimatedRevenue.toLocaleString('en-IN')}\n\n2. ಎರಡನೇ ಆಯ್ಕೆ: ${second.marketName} — ₹${second.latestObservedPrice}/ಕೆಜಿ (ಬೇಡಿಕೆ ಸೂಚ್ಯಂಕ: ${second.demandIndex}/100)\n3. ಹತ್ತಿರದ ಮಂಡಿ: ${local.marketName} — ₹${local.latestObservedPrice}/ಕೆಜಿ\n\nಸಲಹೆ: ನೇರ ಹರಾಜಿನಲ್ಲಿ (Live Bidding) ಕನಿಷ್ಠ ಬೆಲೆಯನ್ನು ₹${Math.round(best.latestObservedPrice * 0.9)}/ಕೆಜಿ ಮತ್ತು ನಿರೀಕ್ಷಿತ ಬೆಲೆಯನ್ನು ₹${Math.round(best.predictedPricePerKg)}/ಕೆಜಿ ಎಂದು ನಿಗದಿಪಡಿಸಿ.`;
  }

  if (lang === 'hi') {
    return `नमस्ते ${user.name} (${user.district})!\n\n${qtyKg} किग्रा ${crop} के लिए डेटाबेस और ML बाज़ार विश्लेषण:\n\n1. सर्वाधिक शुद्ध आय बाज़ार: ${best.marketName} (${best.distanceKm} किमी)\n   • डेटाबेस प्रदर्शन मूल्य: ₹${best.latestObservedPrice}/किग्रा | ML अनुमान: ₹${best.predictedPricePerKg}/किग्रा\n   • परिवहन के बाद अनुमानित शुद्ध आय: ₹${best.netEstimatedRevenue.toLocaleString('en-IN')}\n\n2. दूसरा सर्वश्रेष्ठ विकल्प: ${second.marketName} — ₹${second.latestObservedPrice}/किग्रा (मांग सूचकांक: ${second.demandIndex}/100)\n3. नजदीकी मंडी: ${local.marketName} — ₹${local.latestObservedPrice}/किग्रा\n\nसुझाव: लाइव बोली में न्यूनतम मूल्य ₹${Math.round(best.latestObservedPrice * 0.9)}/किग्रा और अपेक्षित मूल्य ₹${Math.round(best.predictedPricePerKg)}/किग्रा रखें।`;
  }

  const langNote =
    lang !== 'en'
      ? `[${SCHEDULED_LANGUAGES[lang]?.native || lang} Mode — Configure GEMINI_API_KEY in Settings > Secrets for full native LLM translation; showing structured DB advisory]\n\n`
      : '';

  return `${langNote}Market & Selling Recommendation for ${qtyKg} kg of ${crop} (from ${user.district}):

1. Top Net Revenue Market: ${best.marketName} (${best.distanceKm} km away)
   • Observed Demo Mandi Price: ₹${best.latestObservedPrice}/kg
   • Random Forest Forecast: ₹${best.predictedPricePerKg}/kg (Demand Index: ${best.demandIndex}/100)
   • Estimated Net Revenue after ₹${best.estimatedTransportCost.toLocaleString('en-IN')} transport: ₹${best.netEstimatedRevenue.toLocaleString('en-IN')}

2. Strong Alternative: ${second.marketName} (${second.distanceKm} km)
   • Observed Demo Price: ₹${second.latestObservedPrice}/kg | Net Est: ₹${second.netEstimatedRevenue.toLocaleString('en-IN')}

3. Nearest Local Mandi: ${local.marketName} (${local.distanceKm} km)
   • Observed Demo Price: ₹${local.latestObservedPrice}/kg

Recommended Live Bidding Setup:
• Set Minimum Acceptable Price: ₹${Math.round(best.latestObservedPrice * 0.88)}/kg
• Set Expected Price: ₹${Math.round(Math.max(best.latestObservedPrice, best.predictedPricePerKg))}/kg
• Note: Prices above are from the AgriConnect demonstration dataset and ML model, not guaranteed live mandi quotes.`;
}
