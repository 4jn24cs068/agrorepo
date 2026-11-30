# AgriConnect AI — Normalized Database Schema

Database Engine: **SQLite** (WAL mode, `PRAGMA foreign_keys = ON`, PostgreSQL-compatible relational structure).

## Core Tables (18 Tables)
1. **`users`**: Primary identity table (`id`, `name`, `email` UNIQUE, `password_hash`, `role` CHECK `farmer|buyer|admin`, `mobile`, `location`, `district`, `state`, `latitude`, `longitude`, `preferred_language`, `is_verified`, `is_active`, `created_at`).
2. **`farmer_profiles`**: Extended farm metadata (`user_id` FK -> `users.id`, `farm_size_acres`, `primary_crops`, `soil_type`, `irrigation_type`, `fpo_member`, `kyc_status`).
3. **`buyer_profiles`**: Extended commercial buyer metadata (`user_id` FK -> `users.id`, `company_name`, `business_type`, `gst_number`, `license_no`, `kyc_status`).
4. **`products`**: Farmer produce listings (`farmer_id` FK -> `users.id`, `crop_name`, `category`, `variety`, `quantity_kg`, `quality_grade`, `harvest_date`, `location`, `district`, `expected_price_per_kg`, `min_price_per_kg`, `current_highest_bid`, `status` CHECK `open|closed|sold`).
5. **`product_images`**: Produce photography URLs (`product_id` FK -> `products.id`, `image_url`, `is_primary`).
6. **`bids`**: Competitive buyer bids (`product_id` FK -> `products.id`, `buyer_id` FK -> `users.id`, `amount_per_kg`, `quantity_kg`, `total_amount`, `status` CHECK `active|outbid|accepted|rejected`, `created_at`).
7. **`transactions`**: Finalized trade settlements (`product_id` UNIQUE FK, `bid_id` UNIQUE FK, `farmer_id` FK, `buyer_id` FK, `final_price_per_kg`, `total_amount`, `receipt_number` UNIQUE).
8. **`wallets`**: Prepaid buyer escrow wallets (`user_id` UNIQUE FK, `balance` CHECK `>= 0`, `currency`).
9. **`wallet_transactions`**: Immutable wallet ledger (`wallet_id` FK, `user_id` FK, `type`, `amount`, `reference_id`, `balance_after`).
10. **`rewards`**: Farmer loyalty balances & tiers (`farmer_id` UNIQUE FK, `points_balance`, `lifetime_earned`, `lifetime_redeemed`, `tier`).
11. **`reward_rules`**: Admin-configurable loyalty rules (`event_key` UNIQUE, `points`, `max_per_user`, `is_active`).
12. **`reward_transactions`**: Duplicate-safe reward ledger (`UNIQUE(farmer_id, event_key, reference_id)`).
13. **`equipment_products`**: Agri-inputs & machinery catalog (`name`, `category`, `price`, `discount_percent`, `is_sponsored`, `max_points_redeemable`, `stock`).
14. **`equipment_orders`**: Farmer/buyer equipment orders (`user_id` FK, `order_number` UNIQUE, `points_used`, `final_paid`, `order_status`, `items_json`).
15. **`notifications`**: Real-time user alerts (`user_id` FK, `title`, `message`, `type`, `related_id`, `is_read`).
16. **`market_prices`**: Historical APMC demonstration dataset used by charts and the Random Forest regressor.
17. **`ai_recommendations`**: Logged AgriBot conversations (`user_id`, `crop_name`, `query`, `recommendation_text`, `language`, `source_mode`).
18. **`admin_logs`**: Audit trail for administrative actions (`admin_id` FK, `action`, `target_type`, `target_id`, `details`).
