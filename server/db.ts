import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {hashPassword} from './auth.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, {recursive: true});
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, {recursive: true});
}

export const DB_PATH = path.resolve(DATA_DIR, 'surplusm.db');
export {UPLOADS_DIR};

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'donor', 'ngo', 'volunteer', 'recipient')),
      organization TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'San Francisco',
      lat REAL NOT NULL DEFAULT 37.7749,
      lng REAL NOT NULL DEFAULT -122.4194,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS donations (
      id TEXT PRIMARY KEY,
      donor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      food_name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Prepared Meals', 'Bakery & Bread', 'Fresh Produce', 'Dairy & Deli', 'Packaged Dry Goods')),
      quantity REAL NOT NULL,
      unit TEXT NOT NULL,
      estimated_meals INTEGER NOT NULL,
      co2_saved_kg REAL NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      prepared_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      pickup_location TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'San Francisco',
      lat REAL NOT NULL DEFAULT 37.7749,
      lng REAL NOT NULL DEFAULT -122.4194,
      pickup_window TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'requested', 'approved', 'assigned', 'picked_up', 'delivered', 'expired', 'cancelled')),
      qr_code_token TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      donation_id TEXT NOT NULL REFERENCES donations(id) ON DELETE CASCADE,
      requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      requester_role TEXT NOT NULL CHECK(requester_role IN ('ngo', 'recipient')),
      requested_quantity REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'assigned', 'picked_up', 'completed', 'cancelled')),
      volunteer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      pickup_verified_at TEXT,
      delivered_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('info', 'expiry_alert', 'request', 'delivery', 'system')),
      is_read INTEGER NOT NULL DEFAULT 0,
      related_donation_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_donations_status ON donations(status);
    CREATE INDEX IF NOT EXISTS idx_donations_donor ON donations(donor_id);
    CREATE INDEX IF NOT EXISTS idx_requests_donation ON requests(donation_id);
    CREATE INDEX IF NOT EXISTS idx_requests_requester ON requests(requester_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as {count: number};
  if (countRow.count === 0) {
    seedDatabase();
  }
}

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function daysAgo(days: number, extraHours = 0): string {
  return new Date(Date.now() - days * 86400 * 1000 + extraHours * 3600 * 1000).toISOString();
}

function seedDatabase(): void {
  const demoHash = hashPassword('SurplusM2026!');

  const insertUser = db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, organization, phone, address, city, lat, lng, status, created_at)
    VALUES (@id, @name, @email, @password_hash, @role, @organization, @phone, @address, @city, @lat, @lng, 'active', @created_at)
  `);

  const users = [
    {
      id: 'usr-admin-1',
      name: 'Elena Vance',
      email: 'admin@surplusmgo.org',
      password_hash: demoHash,
      role: 'admin',
      organization: 'SurplusM Go Operations',
      phone: '+1 (415) 555-0101',
      address: '100 Market St, Suite 400',
      city: 'San Francisco',
      lat: 37.7936,
      lng: -122.3958,
      created_at: daysAgo(45),
    },
    {
      id: 'usr-donor-1',
      name: 'Marcus Chen',
      email: 'bakery@greenleaf.org',
      password_hash: demoHash,
      role: 'donor',
      organization: 'Greenleaf Artisan Bakery',
      phone: '+1 (415) 555-0142',
      address: '442 Valencia St',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      created_at: daysAgo(40),
    },
    {
      id: 'usr-donor-2',
      name: 'Sofia Alvarez',
      email: 'kitchen@harborbistro.org',
      password_hash: demoHash,
      role: 'donor',
      organization: 'Harbor Bistro & Catering',
      phone: '+1 (415) 555-0188',
      address: '215 Embarcadero Pier',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      created_at: daysAgo(35),
    },
    {
      id: 'usr-ngo-1',
      name: 'Priya Nair',
      email: 'intake@cityharvestngo.org',
      password_hash: demoHash,
      role: 'ngo',
      organization: 'City Harvest Relief NGO',
      phone: '+1 (415) 555-0194',
      address: '780 Mission St',
      city: 'San Francisco',
      lat: 37.7848,
      lng: -122.4041,
      created_at: daysAgo(38),
    },
    {
      id: 'usr-vol-1',
      name: 'David Brooks',
      email: 'dispatch@metrovolunteers.org',
      password_hash: demoHash,
      role: 'volunteer',
      organization: 'Metro Rapid Rescue',
      phone: '+1 (415) 555-0167',
      address: '510 Howard St',
      city: 'San Francisco',
      lat: 37.7879,
      lng: -122.3965,
      created_at: daysAgo(30),
    },
    {
      id: 'usr-rec-1',
      name: 'Maya Lin',
      email: 'maya.lin@community.org',
      password_hash: demoHash,
      role: 'recipient',
      organization: 'Mission Neighborhood Pantry',
      phone: '+1 (415) 555-0123',
      address: '1950 Mission St',
      city: 'San Francisco',
      lat: 37.7659,
      lng: -122.4196,
      created_at: daysAgo(25),
    },
  ];

  const insertDonation = db.prepare(`
    INSERT INTO donations (
      id, donor_id, food_name, category, quantity, unit, estimated_meals, co2_saved_kg,
      description, image_url, prepared_at, expires_at, pickup_location, city, lat, lng,
      pickup_window, status, qr_code_token, created_at
    ) VALUES (
      @id, @donor_id, @food_name, @category, @quantity, @unit, @estimated_meals, @co2_saved_kg,
      @description, @image_url, @prepared_at, @expires_at, @pickup_location, @city, @lat, @lng,
      @pickup_window, @status, @qr_code_token, @created_at
    )
  `);

  const donations = [
    {
      id: 'don-101',
      donor_id: 'usr-donor-1',
      food_name: 'Artisan Sourdough Loaves & Croissants',
      category: 'Bakery & Bread',
      quantity: 38,
      unit: 'loaves',
      estimated_meals: 95,
      co2_saved_kg: 47.5,
      description: 'End-of-day bake including crusty sourdough boules, seeded rye loaves, and butter croissants packed in clean wooden crates.',
      image_url: '/src/assets/images/food_artisan_bakery_1796258129777.jpg',
      prepared_at: hoursFromNow(-6),
      expires_at: hoursFromNow(3.5),
      pickup_location: '442 Valencia St, Rear Loading Bay',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      pickup_window: 'Today, 5:00 PM - 8:30 PM',
      status: 'available',
      qr_code_token: 'SMG-BAK-4921',
      created_at: hoursFromNow(-2),
    },
    {
      id: 'don-102',
      donor_id: 'usr-donor-2',
      food_name: 'Herb-Roasted Chicken & Wild Rice Meal Boxes',
      category: 'Prepared Meals',
      quantity: 65,
      unit: 'servings',
      estimated_meals: 65,
      co2_saved_kg: 62.0,
      description: 'Individually portioned biodegradable kraft meal boxes with herb-roasted chicken breast, wild rice, and steamed broccoli.',
      image_url: '/src/assets/images/food_prepared_meals_1796258130166.jpg',
      prepared_at: hoursFromNow(-2),
      expires_at: hoursFromNow(5.5),
      pickup_location: '215 Embarcadero Pier, Kitchen Entrance',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      pickup_window: 'Today, 4:30 PM - 7:30 PM',
      status: 'available',
      qr_code_token: 'SMG-MLS-8304',
      created_at: hoursFromNow(-1.5),
    },
    {
      id: 'don-103',
      donor_id: 'usr-donor-2',
      food_name: 'Organic Harvest Produce Crates',
      category: 'Fresh Produce',
      quantity: 42,
      unit: 'kg',
      estimated_meals: 105,
      co2_saved_kg: 58.8,
      description: 'Surplus seasonal harvest crates containing curly kale, crisp green apples, heirloom tomatoes, and Valencia oranges.',
      image_url: '/src/assets/images/food_fresh_produce_1796258130180.jpg',
      prepared_at: hoursFromNow(-10),
      expires_at: hoursFromNow(36),
      pickup_location: '215 Embarcadero Pier, Cold Storage Dock',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      pickup_window: 'Daily, 9:00 AM - 6:00 PM',
      status: 'available',
      qr_code_token: 'SMG-PRD-1759',
      created_at: hoursFromNow(-4),
    },
    {
      id: 'don-104',
      donor_id: 'usr-donor-1',
      food_name: 'Chilled Grain Salads & Gourmet Wraps',
      category: 'Dairy & Deli',
      quantity: 48,
      unit: 'boxes',
      estimated_meals: 48,
      co2_saved_kg: 38.4,
      description: 'Sealed clear recyclable deli containers with quinoa roasted-veggie bowls, chicken wraps, and fresh seasonal fruit cups.',
      image_url: '/src/assets/images/food_deli_salads_1796258130782.jpg',
      prepared_at: hoursFromNow(-5),
      expires_at: hoursFromNow(14),
      pickup_location: '442 Valencia St, Deli Counter',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      pickup_window: 'Today, 6:00 PM - 9:00 PM',
      status: 'requested',
      qr_code_token: 'SMG-DEL-6612',
      created_at: hoursFromNow(-3),
    },
    {
      id: 'don-105',
      donor_id: 'usr-donor-2',
      food_name: 'Executive Conference Catering Trays',
      category: 'Prepared Meals',
      quantity: 80,
      unit: 'servings',
      estimated_meals: 80,
      co2_saved_kg: 76.0,
      description: 'Hot-held aluminum gastro trays of roasted salmon, herbed couscous, and glazed carrots ready for insulated transport.',
      image_url: '/src/assets/images/food_prepared_meals_1796258130166.jpg',
      prepared_at: hoursFromNow(-3),
      expires_at: hoursFromNow(4.5),
      pickup_location: '215 Embarcadero Pier, South Gate',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      pickup_window: 'Today, 5:30 PM - 7:30 PM',
      status: 'approved',
      qr_code_token: 'SMG-CAT-9183',
      created_at: hoursFromNow(-3),
    },
    {
      id: 'don-106',
      donor_id: 'usr-donor-1',
      food_name: 'Whole-Grain Pantry Baguettes & Rolls',
      category: 'Bakery & Bread',
      quantity: 54,
      unit: 'loaves',
      estimated_meals: 110,
      co2_saved_kg: 52.0,
      description: 'Fresh multigrain baguettes and brioche dinner rolls sorted into sealed food-safe distribution bags.',
      image_url: '/src/assets/images/food_artisan_bakery_1796258129777.jpg',
      prepared_at: daysAgo(1),
      expires_at: hoursFromNow(8),
      pickup_location: '442 Valencia St, Rear Loading Bay',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      pickup_window: 'Today, 4:00 PM - 8:00 PM',
      status: 'assigned',
      qr_code_token: 'SMG-BAK-3048',
      created_at: daysAgo(1),
    },
    {
      id: 'don-107',
      donor_id: 'usr-donor-2',
      food_name: 'Weekend Farmers Market Vegetable Surplus',
      category: 'Fresh Produce',
      quantity: 95,
      unit: 'kg',
      estimated_meals: 235,
      co2_saved_kg: 133.0,
      description: 'Root vegetables, leafy greens, and orchard fruit donated after Sunday farmers market close.',
      image_url: '/src/assets/images/food_fresh_produce_1796258130180.jpg',
      prepared_at: daysAgo(3),
      expires_at: daysAgo(1),
      pickup_location: '215 Embarcadero Pier',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      pickup_window: 'Completed',
      status: 'delivered',
      qr_code_token: 'SMG-PRD-5520',
      created_at: daysAgo(3),
    },
    {
      id: 'don-108',
      donor_id: 'usr-donor-1',
      food_name: 'Bulk Oat Flour & Dry Pasta Cases',
      category: 'Packaged Dry Goods',
      quantity: 60,
      unit: 'kg',
      estimated_meals: 180,
      co2_saved_kg: 84.0,
      description: 'Unopened shelf-stable organic rolled oats, whole-wheat pasta, and lentil dry packs.',
      image_url: '/src/assets/images/food_deli_salads_1796258130782.jpg',
      prepared_at: daysAgo(6),
      expires_at: hoursFromNow(400),
      pickup_location: '442 Valencia St, Dry Goods Storage',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      pickup_window: 'Completed',
      status: 'delivered',
      qr_code_token: 'SMG-DRY-7190',
      created_at: daysAgo(6),
    },
    {
      id: 'don-109',
      donor_id: 'usr-donor-2',
      food_name: 'Corporate Summit Lunch Box Surplus',
      category: 'Prepared Meals',
      quantity: 120,
      unit: 'servings',
      estimated_meals: 120,
      co2_saved_kg: 114.0,
      description: 'Individually sealed balanced lunch boxes delivered to regional shelter kitchens.',
      image_url: '/src/assets/images/food_prepared_meals_1796258130166.jpg',
      prepared_at: daysAgo(9),
      expires_at: daysAgo(8),
      pickup_location: '215 Embarcadero Pier',
      city: 'San Francisco',
      lat: 37.7955,
      lng: -122.3937,
      pickup_window: 'Completed',
      status: 'delivered',
      qr_code_token: 'SMG-MLS-2294',
      created_at: daysAgo(9),
    },
    {
      id: 'don-110',
      donor_id: 'usr-donor-1',
      food_name: 'Artisan Morning Pastry Assortment',
      category: 'Bakery & Bread',
      quantity: 45,
      unit: 'boxes',
      estimated_meals: 90,
      co2_saved_kg: 45.0,
      description: 'Assorted savory scones, sourdough rolls, and fruit danishes packed for morning distribution.',
      image_url: '/src/assets/images/food_artisan_bakery_1796258129777.jpg',
      prepared_at: daysAgo(12),
      expires_at: daysAgo(11),
      pickup_location: '442 Valencia St',
      city: 'San Francisco',
      lat: 37.7654,
      lng: -122.4218,
      pickup_window: 'Completed',
      status: 'delivered',
      qr_code_token: 'SMG-BAK-1187',
      created_at: daysAgo(12),
    },
  ];

  const insertRequest = db.prepare(`
    INSERT INTO requests (
      id, donation_id, requester_id, requester_role, requested_quantity, notes,
      status, volunteer_id, pickup_verified_at, delivered_at, created_at
    ) VALUES (
      @id, @donation_id, @requester_id, @requester_role, @requested_quantity, @notes,
      @status, @volunteer_id, @pickup_verified_at, @delivered_at, @created_at
    )
  `);

  const requests = [
    {
      id: 'req-201',
      donation_id: 'don-104',
      requester_id: 'usr-rec-1',
      requester_role: 'recipient',
      requested_quantity: 24,
      notes: 'Requesting for Mission Neighborhood evening community table.',
      status: 'pending',
      volunteer_id: null,
      pickup_verified_at: null,
      delivered_at: null,
      created_at: hoursFromNow(-2.5),
    },
    {
      id: 'req-202',
      donation_id: 'don-105',
      requester_id: 'usr-ngo-1',
      requester_role: 'ngo',
      requested_quantity: 80,
      notes: 'City Harvest evening shelter meal service; insulated cambros ready.',
      status: 'approved',
      volunteer_id: null,
      pickup_verified_at: null,
      delivered_at: null,
      created_at: hoursFromNow(-2),
    },
    {
      id: 'req-203',
      donation_id: 'don-106',
      requester_id: 'usr-ngo-1',
      requester_role: 'ngo',
      requested_quantity: 54,
      notes: 'Morning distribution across 3 partner family pantries.',
      status: 'assigned',
      volunteer_id: 'usr-vol-1',
      pickup_verified_at: null,
      delivered_at: null,
      created_at: hoursFromNow(-16),
    },
    {
      id: 'req-204',
      donation_id: 'don-107',
      requester_id: 'usr-ngo-1',
      requester_role: 'ngo',
      requested_quantity: 95,
      notes: 'Weekend fresh produce distribution.',
      status: 'completed',
      volunteer_id: 'usr-vol-1',
      pickup_verified_at: daysAgo(2, -4),
      delivered_at: daysAgo(2, -2),
      created_at: daysAgo(3),
    },
    {
      id: 'req-205',
      donation_id: 'don-108',
      requester_id: 'usr-ngo-1',
      requester_role: 'ngo',
      requested_quantity: 60,
      notes: 'Monthly dry staples restock.',
      status: 'completed',
      volunteer_id: 'usr-vol-1',
      pickup_verified_at: daysAgo(5, -5),
      delivered_at: daysAgo(5, -3),
      created_at: daysAgo(6),
    },
    {
      id: 'req-206',
      donation_id: 'don-109',
      requester_id: 'usr-ngo-1',
      requester_role: 'ngo',
      requested_quantity: 120,
      notes: 'Emergency shelter dinner support.',
      status: 'completed',
      volunteer_id: 'usr-vol-1',
      pickup_verified_at: daysAgo(8, -6),
      delivered_at: daysAgo(8, -4),
      created_at: daysAgo(9),
    },
    {
      id: 'req-207',
      donation_id: 'don-110',
      requester_id: 'usr-rec-1',
      requester_role: 'recipient',
      requested_quantity: 45,
      notes: 'Senior breakfast program.',
      status: 'completed',
      volunteer_id: 'usr-vol-1',
      pickup_verified_at: daysAgo(11, -5),
      delivered_at: daysAgo(11, -3),
      created_at: daysAgo(12),
    },
  ];

  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, type, is_read, related_donation_id, created_at)
    VALUES (@id, @user_id, @title, @message, @type, @is_read, @related_donation_id, @created_at)
  `);

  const notifications = [
    {
      id: 'not-1',
      user_id: 'usr-donor-1',
      title: 'Expiry Alert: 3.5 Hours Remaining',
      message: 'Artisan Sourdough Loaves & Croissants (38 loaves) expires soon. Nearby NGOs have been notified.',
      type: 'expiry_alert',
      is_read: 0,
      related_donation_id: 'don-101',
      created_at: hoursFromNow(-1),
    },
    {
      id: 'not-2',
      user_id: 'usr-donor-1',
      title: 'New Food Request Received',
      message: 'Maya Lin requested 24 boxes of Chilled Grain Salads & Gourmet Wraps.',
      type: 'request',
      is_read: 0,
      related_donation_id: 'don-104',
      created_at: hoursFromNow(-2.4),
    },
    {
      id: 'not-3',
      user_id: 'usr-ngo-1',
      title: 'Donation Request Approved',
      message: 'Harbor Bistro & Catering approved your request for 80 servings of Executive Conference Catering Trays. Ready for volunteer dispatch.',
      type: 'delivery',
      is_read: 0,
      related_donation_id: 'don-105',
      created_at: hoursFromNow(-1.5),
    },
    {
      id: 'not-4',
      user_id: 'usr-vol-1',
      title: 'New Pickup Task Available',
      message: '80 servings ready at 215 Embarcadero Pier for City Harvest Relief NGO.',
      type: 'delivery',
      is_read: 0,
      related_donation_id: 'don-105',
      created_at: hoursFromNow(-1.4),
    },
    {
      id: 'not-5',
      user_id: 'usr-rec-1',
      title: 'Surplus Food Available Nearby',
      message: 'Artisan Sourdough Loaves & Croissants is available 0.4 km away at Greenleaf Artisan Bakery.',
      type: 'expiry_alert',
      is_read: 0,
      related_donation_id: 'don-101',
      created_at: hoursFromNow(-0.5),
    },
  ];

  const runSeed = db.transaction(() => {
    for (const u of users) insertUser.run(u);
    for (const d of donations) insertDonation.run(d);
    for (const r of requests) insertRequest.run(r);
    for (const n of notifications) insertNotif.run(n);
  });

  runSeed();
}

export function createNotification(params: {
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'expiry_alert' | 'request' | 'delivery' | 'system';
  related_donation_id?: string | null;
}): void {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, type, is_read, related_donation_id, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    `not-${crypto.randomUUID().slice(0, 8)}`,
    params.user_id,
    params.title,
    params.message,
    params.type,
    params.related_donation_id ?? null,
    new Date().toISOString(),
  );
}
