export type UserRole = 'farmer' | 'buyer' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string | null;
  role: UserRole;
  mobile: string;
  location: string;
  district: string;
  state: string;
  latitude?: number;
  longitude?: number;
  preferred_language: string;
  is_verified: number;
  is_active?: number;
  created_at?: string;
}

export interface Product {
  id: number;
  farmer_id: number;
  crop_name: string;
  category: string;
  variety: string;
  quantity_kg: number;
  quality_grade: string;
  harvest_date: string;
  location: string;
  district: string;
  latitude: number;
  longitude: number;
  expected_price_per_kg: number;
  min_price_per_kg: number;
  current_highest_bid: number;
  status: 'open' | 'closed' | 'sold';
  description: string;
  created_at: string;
  closed_at?: string;
  farmer_name?: string;
  farmer_mobile?: string;
  farmer_verified?: number;
  fpo_member?: string;
  primary_image?: string;
  bid_count?: number;
}

export interface Bid {
  id: number;
  product_id: number;
  buyer_id: number;
  amount_per_kg: number;
  quantity_kg: number;
  total_amount: number;
  message: string;
  status: 'active' | 'outbid' | 'accepted' | 'rejected';
  created_at: string;
  buyer_name?: string;
  buyer_district?: string;
  buyer_verified?: number;
  company_name?: string;
  business_type?: string;
  crop_name?: string;
  variety?: string;
  listing_status?: string;
  current_highest_bid?: number;
  farmer_name?: string;
  expected_price_per_kg?: number;
  listing_qty?: number;
}

export interface TransactionRecord {
  id: number;
  product_id: number;
  bid_id: number;
  farmer_id: number;
  buyer_id: number;
  final_price_per_kg: number;
  quantity_kg: number;
  total_amount: number;
  payment_status: string;
  receipt_number: string;
  created_at: string;
  crop_name?: string;
  variety?: string;
  location?: string;
  district?: string;
  farmer_name?: string;
  farmer_mobile?: string;
  buyer_name?: string;
  buyer_company?: string;
  company_name?: string;
}

export interface EquipmentProduct {
  id: number;
  name: string;
  category: string;
  brand: string;
  price: number;
  discount_percent: number;
  sponsored_offer_text: string;
  is_sponsored: number;
  max_points_redeemable: number;
  stock: number;
  description: string;
  specs_json: string;
  image_url: string;
}

export interface EquipmentOrderLineItem {
  id: number;
  name: string;
  qty: number;
  unitPrice: number;
  discountedUnit: number;
  description?: string;
  image_url?: string;
  category?: string;
  brand?: string;
}

export interface EquipmentOrder {
  id: number;
  user_id: number;
  order_number: string;
  total_mrp: number;
  points_used: number;
  discount_amount: number;
  final_paid: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  delivery_address: string;
  created_at: string;
  items: EquipmentOrderLineItem[];
  customer_name: string;
  customer_email: string | null;
  customer_mobile: string;
}
