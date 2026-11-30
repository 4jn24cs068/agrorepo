# AgriConnect AI — REST & WebSocket API Documentation

## Authentication & Profile
- `POST /api/auth/register` — Register free Farmer account (+100 welcome points) or Buyer account (₹50,000 simulated prepaid wallet).
- `POST /api/auth/login` — Authenticate with email and password, returns JWT Bearer token.
- `GET /api/auth/me` — Fetch authenticated user profile, rewards/wallet summary.
- `PUT /api/auth/profile` — Update user profile and preferred language (22 scheduled Indian languages).
- `GET /api/auth/notifications` & `POST /api/auth/notifications/read-all` — Fetch/mark read notifications.

## Marketplace & Farmer Workspace
- `GET /api/products` — Search & filter crops (`search`, `crop`, `category`, `district`, `quality`, `status`, `maxPrice`, `minQty`).
- `GET /api/products/:id` — Fetch listing details, images, farmer profile, bid history, and settled transaction.
- `POST /api/products` — *(Farmer)* Publish new crop listing (+75 reward points).
- `PUT /api/products/:id` & `DELETE /api/products/:id` — *(Farmer owner / Admin)* Edit or delete open listing.
- `POST /api/upload-image` — *(Farmer)* Upload JPEG/PNG/WebP crop image up to 5MB.
- `GET /api/farmer/dashboard` — *(Farmer)* KPIs, listings, active incoming bids, completed transactions, notifications.

## Live Competitive Bidding (REST + Socket.IO)
- `POST /api/bids` — *(Buyer)* Place competitive bid (validated against `min_price_per_kg`, `current_highest_bid`, open status, and wallet balance). Emits `bid:placed` and `notification:new`.
- `POST /api/bids/:bidId/accept` — *(Farmer owner)* Atomically closes listing, debits buyer wallet, creates transaction & receipt, awards +250 farmer reward points, emits `listing:closed`.
- `POST /api/bids/:bidId/reject` — *(Farmer owner)* Rejects bid and recalculates highest active bid.
- `GET /api/buyer/dashboard` — *(Buyer)* Wallet summary, active/outbid bids, accepted purchases.

## Wallet, Rewards & Equipment Store
- `GET /api/wallet` & `POST /api/wallet/deposit` — *(Buyer)* View prepaid ledger and deposit simulated funds.
- `GET /api/rewards` & `POST /api/rewards/redeem` — *(Farmer)* View points balance, rules, history, and redeem vouchers.
- `GET /api/equipment`, `POST /api/equipment/orders`, `GET /api/equipment/orders/my` — Equipment catalog, loyalty-integrated checkout, and order tracking.

## AI Intelligence & Admin
- `GET /api/analytics/overview` — Historical crop/market price charts & Haversine market recommendations.
- `POST /api/analytics/predict` — Random Forest Regression price prediction with R²/MAE/RMSE metrics.
- `POST /api/agribot/chat` — Multilingual AI advisor (`gemini-4-hydrogen` when configured, or DB-grounded simulated engine).
- `GET /api/admin/overview`, `PATCH /api/admin/users/:id`, `PATCH /api/admin/reward-rules/:id`, `PATCH /api/admin/equipment/:id`, `GET /api/admin/reports/transactions.csv` — Admin governance & CSV reporting.
