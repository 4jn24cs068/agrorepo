# AgriConnect AI — System Architecture

## 1. Overview
AgriConnect AI is a full-stack farmer-to-market direct trading, real-time competitive bidding, and multilingual agricultural intelligence platform developed for **JNN College of Engineering, Shivamogga**.

## 2. Layered Architecture
- **Presentation Layer (React 19 + Vite + TypeScript + Tailwind CSS v4)**
  - Role-specific workspaces for Farmers, Buyers, and Administrators.
  - Real-time Socket.IO client with automatic polling fallback for live auction rooms.
  - Interactive charts via Recharts and geospatial visualization via OpenStreetMap + Leaflet.
  - Multilingual translation dictionary supporting all 22 constitutionally scheduled Indian languages with Web Speech API voice input and Text-to-Speech output.
  - Client-side PDF digital receipt generation via `jsPDF`.

- **Application & Real-Time Layer (Node.js + Express + Socket.IO)**
  - Modular REST routes under `server/routes/*` (`auth`, `marketplace`, `bidding`, `wallet`, `rewards`, `equipment`, `analytics`, `agribot`, `admin`).
  - Room-based Socket.IO event broadcasting (`listing:<id>` for bid ticks & auction close; `user:<id>` for instant farmer/buyer notifications).
  - Security middleware: `bcryptjs` password hashing, JWT Bearer authentication, role-based access guards (`farmer`, `buyer`, `admin`), sliding-window rate limiting, and confined `multer` image uploads.

- **Intelligence & Analytics Layer**
  - **AgriBot Service (`server/services/agribot.ts`)**: Calls Google Gemini (`gemini-4-hydrogen` via `@google/genai`) strictly server-side when `GEMINI_API_KEY` is configured, and falls back transparently to a DB-grounded Agricultural Rules Engine when running offline/without keys.
  - **Random Forest Price Predictor (`server/ml/pricePredictor.ts`)**: Trains an ensemble of 20 decision trees with feature subsampling and bootstrap aggregation on historical `market_prices` records, computing holdout R², MAE, RMSE, confidence intervals, and Haversine transport-adjusted market rankings.

- **Persistence Layer (SQLite via `better-sqlite3`)**
  - Normalized 18-table relational schema with foreign keys, check constraints, unique anti-duplication keys, and ACID `db.transaction(...)` blocks for atomic bid acceptance, wallet settlement, and reward allocation.
