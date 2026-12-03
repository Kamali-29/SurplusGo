export type UserRole = 'admin' | 'donor' | 'ngo' | 'volunteer' | 'recipient';
export type UserStatus = 'active' | 'suspended';

export type FoodCategory =
  | 'Prepared Meals'
  | 'Bakery & Bread'
  | 'Fresh Produce'
  | 'Dairy & Deli'
  | 'Packaged Dry Goods';

export type DonationStatus =
  | 'available'
  | 'requested'
  | 'approved'
  | 'assigned'
  | 'picked_up'
  | 'delivered'
  | 'expired'
  | 'cancelled';

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'assigned'
  | 'picked_up'
  | 'completed'
  | 'cancelled';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  phone: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  status: UserStatus;
  created_at: string;
}

export interface Donation {
  id: string;
  donor_id: string;
  donor_name?: string;
  donor_organization?: string;
  donor_phone?: string;
  food_name: string;
  category: FoodCategory;
  quantity: number;
  unit: string;
  estimated_meals: number;
  co2_saved_kg: number;
  description: string;
  image_url: string;
  prepared_at: string;
  expires_at: string;
  pickup_location: string;
  city: string;
  lat: number;
  lng: number;
  pickup_window: string;
  status: DonationStatus;
  qr_code_token: string;
  created_at: string;
  hours_remaining?: number;
  is_expiring_soon?: boolean;
  distance_km?: number;
}

export interface FoodRequest {
  id: string;
  donation_id: string;
  requester_id: string;
  requester_role: 'ngo' | 'recipient';
  requested_quantity: number;
  notes: string;
  status: RequestStatus;
  volunteer_id: string | null;
  pickup_verified_at: string | null;
  delivered_at: string | null;
  created_at: string;
  food_name: string;
  category: FoodCategory;
  unit: string;
  donation_quantity: number;
  image_url: string;
  pickup_location: string;
  city: string;
  pickup_window: string;
  expires_at: string;
  donation_status: DonationStatus;
  qr_code_token: string;
  estimated_meals: number;
  co2_saved_kg: number;
  donor_id: string;
  donor_name: string;
  donor_organization: string;
  donor_phone: string;
  requester_name: string;
  requester_organization: string;
  requester_address: string;
  requester_phone: string;
  volunteer_name: string | null;
  volunteer_organization: string | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'expiry_alert' | 'request' | 'delivery' | 'system';
  is_read: number;
  related_donation_id: string | null;
  created_at: string;
}

export interface AnalyticsData {
  summary: {
    total_donations: number;
    available_count: number;
    active_pipeline_count: number;
    delivered_count: number;
    meals_saved: number;
    co2_saved_kg: number;
    total_meals_pledged: number;
    total_co2_potential_kg: number;
  };
  byCategory: Array<{
    category: string;
    listings: number;
    meals: number;
    co2_kg: number;
  }>;
  byStatus: Array<{
    status: string;
    count: number;
  }>;
  dailyRows: Array<{
    day: string;
    meals: number;
    co2_kg: number;
    donations: number;
  }>;
  topDonors: Array<{
    organization: string;
    name: string;
    donations: number;
    meals: number;
    co2_kg: number;
  }>;
}

export interface AdminOverview {
  users: {
    total_users: number;
    donors: number;
    ngos: number;
    volunteers: number;
    recipients: number;
  };
  donations: {
    total_donations: number;
    available: number;
    completed: number;
    meals_rescued: number;
    co2_saved_kg: number;
  };
  requests: {
    pending_requests: number;
    completed_requests: number;
  };
}
