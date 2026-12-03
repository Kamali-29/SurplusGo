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

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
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

export interface SafeUser {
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

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
}
