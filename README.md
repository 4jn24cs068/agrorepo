# AgriConnect AI
### An Intelligent Farmer-to-Market Direct Trading and Bidding Platform
**Academic Project — JNN College of Engineering, Shivamogga, Karnataka**

## 1. Project Introduction & Problem Statement
Smallholder Indian farmers often lose 20–35% of harvest value to fragmented intermediaries, opaque mandi pricing, and language barriers. **AgriConnect AI** solves this by enabling farmers to register for free, list crops directly, receive competing real-time bids from verified buyers, consult a multilingual voice AI assistant across 22 scheduled Indian languages, inspect Random Forest price forecasts, and earn loyalty points redeemable on farming equipment.

## 2. Core Features & Requirement Checklist
- **Free Farmer Onboarding & RBAC**: Zero-fee farmer registration, buyer registration with prepaid sandbox wallet, admin oversight, `bcryptjs` hashing, and JWT Bearer authentication.
- **Direct Agricultural Marketplace**: Search & filter across 10 crop categories (Tomato, Rice, Wheat, Onion, Cotton, Sugarcane, Maize, Potato, Chilli, Other), district, quality grade, quantity, and price, plus interactive OpenStreetMap view.
- **Real-Time Competitive Bidding**: Stock-market-inspired auction screen with Recharts bid progression chart, Socket.IO WebSocket live updates + polling fallback, buyer increment controls, atomic farmer bid acceptance, automatic listing closure, and `jsPDF` receipt generation.
- **AgriBot AI & 22-Language Voice Assistant**: Backend Google Gemini integration (`gemini-4-hydrogen`) with automatic DB-grounded Simulated Rules Engine fallback, Web Speech API microphone input & Text-to-Speech output, and full UI translations in English, Kannada (`kn`), and Hindi (`hi`).
- **Farmer Loyalty & Rewards**: Automated duplicate-safe point allocation for registration, profile completion, listing creation, and completed sales.
- **Agricultural Equipment Marketplace**: Categorized store with product comparison, simulated company-sponsored offers, loyalty point redemption slider, cart checkout, and order tracking. Confirmed orders can be cancelled; buyer wallet charges are refunded and redeemed farmer points are restored.
- **AI Market Intelligence Dashboard**: Pure TypeScript Random Forest Regressor trained on historical regional APMC data with R²/MAE/RMSE validation metrics, demand trends, and Haversine transport-adjusted market recommendations.
- **Prepaid Buyer Wallet**: Atomic server-side escrow ledger, simulated payment gateway deposits, low-balance alerts, negative-balance protection, and persisted/realtime notifications for credits, debits, and refunds.
- **Admin Governance Console**: KPI telemetry, farmer/buyer KYC verification, live bid monitoring, reward rule & equipment discount configuration, audit logs, and CSV export.

## 3. Local Demonstration Accounts
> **Note:** The credentials below are strictly **local demonstration accounts** seeded automatically into SQLite on first launch.

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Farmer (Demo)** | Ramesh Gowda (Shivamogga) | `farmer@agriconnect.in` | `AgriDemo@2026` |
| **Buyer 1 (Demo)** | Vikram Mehta (FreshBasket Retail) | `buyer@agriconnect.in` | `AgriDemo@2026` |
| **Buyer 2 (Demo)** | Priya Nair (Malnad Agro Exports) | `buyer2@agriconnect.in` | `AgriDemo@2026` |
| **Admin (Demo)** | Dr. Ananya Rao | `admin@agriconnect.in` | `AgriDemo@2026` |

## 4. Installation & Running on Windows 10/11 (Visual Studio Code)
1. **Prerequisites**: Install Node.js 20+ LTS and Visual Studio Code.
2. **Install Dependencies**:
   ```bash
   npm install
   ```
3. **Environment Configuration**:
   Copy `.env.example` to `.env`. Add `GEMINI_API_KEY` for live Gemini responses (otherwise AgriBot uses the built-in simulated DB-grounded engine). Local development displays a generated development OTP; production registration requires a Twilio Verify Service configured with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID`:
   ```bash
   copy .env.example .env
   ```
4. **Run Full-Stack Development Server (Express + Socket.IO + Vite + SQLite)**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.
5. **Run Automated Functional Tests**:
   ```bash
   npm test
   ```
6. **Production Build**:
   ```bash
   npm run build
   npm start
   ```

## 5. End-to-End Live Bidding Demonstration Script
1. Sign in as **Demo Farmer (`farmer@agriconnect.in`)** or register a new free farmer account and list **500 kg of Tomatoes** (or open existing Listing #1).
2. Open **Tab 1** in your browser and sign in as **Demo Buyer 1 (`buyer@agriconnect.in`)**. Navigate to the Tomato Live Auction.
3. Open **Tab 2** and sign in as **Demo Buyer 2 (`buyer2@agriconnect.in`)**. Place a higher bid and watch **Tab 1** and the Farmer screen update in real time!
4. On the Farmer screen, click **Accept Bid & Close Lot**.
5. Verify that the listing closes automatically, further bidding is blocked, a PDF receipt downloads, the Farmer receives **+250 reward points**, the Buyer's prepaid wallet is debited atomically, and the Admin Console records the transaction.

## 6. Dataset Attribution & Disclaimers
- Market price trends, crop lots, buyer companies, and equipment offers are **simulated demonstration datasets** created for academic evaluation at JNN College of Engineering, Shivamogga.
- Simulated payment gateways and ML forecasts are educational prototypes and do not process real financial transactions or guarantee future commodity prices.
