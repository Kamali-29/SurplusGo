import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import QRCode from 'qrcode';
import {createServer as createViteServer} from 'vite';
import {
  hashPassword,
  verifyPassword,
  signToken,
  toSafeUser,
  requireAuth,
  optionalAuth,
  requireRole,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {db, initDatabase, createNotification, UPLOADS_DIR} from './server/db.ts';
import type {UserRow, UserRole, FoodCategory} from './server/types.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({limit: '6mb'}));

const ALLOWED_SELF_ROLES: UserRole[] = ['donor', 'ngo', 'volunteer', 'recipient'];
const VALID_CATEGORIES: FoodCategory[] = [
  'Prepared Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Dairy & Deli',
  'Packaged Dry Goods',
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function estimateImpact(category: FoodCategory, quantity: number, unit: string): {meals: number; co2Kg: number} {
  let kgEquivalent = quantity;
  if (unit === 'servings' || unit === 'boxes') kgEquivalent = quantity * 0.45;
  else if (unit === 'loaves') kgEquivalent = quantity * 0.7;

  const multiplierByCat: Record<FoodCategory, number> = {
    'Prepared Meals': 2.1,
    'Bakery & Bread': 1.8,
    'Fresh Produce': 1.4,
    'Dairy & Deli': 1.7,
    'Packaged Dry Goods': 1.5,
  };
  const meals = Math.max(1, Math.round(unit === 'servings' || unit === 'boxes' ? quantity : kgEquivalent * 2.2));
  const co2Kg = Math.round(kgEquivalent * (multiplierByCat[category] || 1.6) * 10) / 10;
  return {meals, co2Kg};
}

function refreshExpiries(): void {
  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE donations
    SET status = 'expired'
    WHERE status = 'available' AND expires_at < ?
  `).run(nowIso);
}

// Serve uploaded images safely with path traversal boundary check
app.get('/api/uploads/:filename', (req, res) => {
  const rawName = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(rawName)) {
    res.status(400).json({error: 'Invalid filename'});
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({error: 'File not found'});
    return;
  }
  res.sendFile(resolved);
});

app.post('/api/uploads', requireAuth, (req: AuthenticatedRequest, res) => {
  const {dataUrl} = req.body as {dataUrl?: string};
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    res.status(400).json({error: 'Please provide a valid image file (PNG, JPEG, or WebP).'});
    return;
  }

  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({error: 'Unsupported image format. Use PNG, JPEG, or WebP.'});
    return;
  }

  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 3 * 1024 * 1024) {
    res.status(400).json({error: 'Image size must be 3 MB or less.'});
    return;
  }

  const fileName = `food-${crypto.randomUUID()}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, fileName);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({error: 'Invalid file destination.'});
    return;
  }

  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({imageUrl: `/api/uploads/${fileName}`});
});

// Public health & impact overview for Landing Page
app.get('/api/health', (_req, res) => {
  res.json({status: 'ok'});
});

app.get('/api/public/impact', (_req, res) => {
  refreshExpiries();
  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS total_donations,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN estimated_meals ELSE 0 END), 0) AS meals_delivered,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN co2_saved_kg ELSE 0 END), 0) AS co2_saved_kg,
        COALESCE(SUM(estimated_meals), 0) AS total_meals_pledged,
        COUNT(CASE WHEN status = 'available' THEN 1 END) AS active_listings
      FROM donations
    `)
    .get() as {
      total_donations: number;
      meals_delivered: number;
      co2_saved_kg: number;
      total_meals_pledged: number;
      active_listings: number;
    };

  const partnerCounts = db
    .prepare(`
      SELECT
        COUNT(CASE WHEN role = 'donor' THEN 1 END) AS donors,
        COUNT(CASE WHEN role = 'ngo' THEN 1 END) AS ngos,
        COUNT(CASE WHEN role = 'volunteer' THEN 1 END) AS volunteers
      FROM users WHERE status = 'active'
    `)
    .get() as {donors: number; ngos: number; volunteers: number};

  const featured = db
    .prepare(`
      SELECT d.id, d.food_name, d.category, d.quantity, d.unit, d.estimated_meals, d.image_url,
             d.expires_at, d.pickup_location, d.city, d.pickup_window, d.status,
             u.organization AS donor_organization
      FROM donations d
      JOIN users u ON u.id = d.donor_id
      WHERE d.status IN ('available', 'requested', 'approved')
      ORDER BY d.expires_at ASC
      LIMIT 4
    `)
    .all();

  res.json({totals, partnerCounts, featured});
});

// Authentication routes
app.post('/api/auth/register', (req, res) => {
  const {name, email, password, role, organization, phone, address, city} = req.body as {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
    organization?: string;
    phone?: string;
    address?: string;
    city?: string;
  };

  if (!name || !name.trim() || !email || !email.trim() || !password) {
    res.status(400).json({error: 'Full name, email, and password are required.'});
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    res.status(400).json({error: 'Please enter a valid email address.'});
    return;
  }

  if (password.length < 8) {
    res.status(400).json({error: 'Password must be at least 8 characters long.'});
    return;
  }

  const targetRole = (role || 'recipient') as UserRole;
  if (!ALLOWED_SELF_ROLES.includes(targetRole)) {
    res.status(400).json({error: 'Invalid role selected. Choose Donor, NGO, Volunteer, or Recipient.'});
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({error: 'An account with this email already exists.'});
    return;
  }

  const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const jitterLat = 37.76 + (Math.random() * 0.04);
  const jitterLng = -122.43 + (Math.random() * 0.04);

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, organization, phone, address, city, lat, lng, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(
    id,
    name.trim(),
    normalizedEmail,
    hashPassword(password),
    targetRole,
    (organization || name).trim(),
    (phone || '').trim(),
    (address || 'Civic Center Plaza').trim(),
    (city || 'San Francisco').trim(),
    Math.round(jitterLat * 10000) / 10000,
    Math.round(jitterLng * 10000) / 10000,
    now,
  );

  createNotification({
    user_id: id,
    title: 'Welcome to SurplusM Go',
    message: 'Your account is active. Explore live food listings and real-time community impact.',
    type: 'system',
  });

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
  const token = signToken({
    sub: userRow.id,
    email: userRow.email,
    role: userRow.role,
    name: userRow.name,
  });

  res.status(201).json({token, user: toSafeUser(userRow)});
});

app.post('/api/auth/login', (req, res) => {
  const {email, password} = req.body as {email?: string; password?: string};
  if (!email || !password) {
    res.status(400).json({error: 'Email and password are required.'});
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as UserRow | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({error: 'Invalid email or password.'});
    return;
  }

  if (userRow.status !== 'active') {
    res.status(403).json({error: 'This account has been suspended. Contact an administrator.'});
    return;
  }

  const token = signToken({
    sub: userRow.id,
    email: userRow.email,
    role: userRow.role,
    name: userRow.name,
  });

  res.json({token, user: toSafeUser(userRow)});
});

app.post('/api/auth/forgot-password', (req, res) => {
  const {email} = req.body as {email?: string};
  if (!email || !email.trim()) {
    res.status(400).json({error: 'Please enter your account email address.'});
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail) as {id: string} | undefined;

  if (!userRow) {
    res.json({
      message: 'If an account matches that email, a 6-digit verification code has been issued.',
    });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO password_resets (id, email, code_hash, expires_at, used, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(`rst-${crypto.randomUUID().slice(0, 8)}`, normalizedEmail, hashPassword(code), expiresAt, new Date().toISOString());

  res.json({
    message: 'Verification code generated. Enter the 6-digit code below to reset your password.',
    verificationCodePreview: code,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const {email, code, newPassword} = req.body as {email?: string; code?: string; newPassword?: string};
  if (!email || !code || !newPassword) {
    res.status(400).json({error: 'Email, verification code, and new password are required.'});
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({error: 'New password must be at least 8 characters.'});
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const resetRow = db
    .prepare(`
      SELECT * FROM password_resets
      WHERE email = ? AND used = 0 AND expires_at > ?
      ORDER BY created_at DESC LIMIT 1
    `)
    .get(normalizedEmail, new Date().toISOString()) as
    | {id: string; code_hash: string}
    | undefined;

  if (!resetRow || !verifyPassword(code.trim(), resetRow.code_hash)) {
    res.status(400).json({error: 'Invalid or expired verification code.'});
    return;
  }

  db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE email = ?').run(hashPassword(newPassword), normalizedEmail);
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);
  })();

  res.json({message: 'Password updated successfully. You can now sign in.'});
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRow | undefined;
  if (!userRow) {
    res.status(404).json({error: 'User not found.'});
    return;
  }
  res.json({user: toSafeUser(userRow)});
});

app.patch('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const {name, organization, phone, address, city} = req.body as {
    name?: string;
    organization?: string;
    phone?: string;
    address?: string;
    city?: string;
  };
  if (!name || !name.trim()) {
    res.status(400).json({error: 'Name cannot be empty.'});
    return;
  }

  db.prepare(`
    UPDATE users
    SET name = ?, organization = ?, phone = ?, address = ?, city = ?
    WHERE id = ?
  `).run(
    name.trim(),
    (organization || '').trim(),
    (phone || '').trim(),
    (address || '').trim(),
    (city || 'San Francisco').trim(),
    req.user!.sub,
  );

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRow;
  res.json({user: toSafeUser(updated)});
});

// Donations endpoints
app.get('/api/donations', optionalAuth, (req: AuthenticatedRequest, res) => {
  refreshExpiries();
  const {category, city, status, search, minQuantity, expiringSoon, mine, maxDistanceKm} = req.query as Record<
    string,
    string | undefined
  >;

  let currentUser: UserRow | undefined;
  if (req.user) {
    currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub) as UserRow | undefined;
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (category && category !== 'all') {
    conditions.push('d.category = ?');
    params.push(category);
  }
  if (city && city !== 'all') {
    conditions.push('LOWER(d.city) LIKE ?');
    params.push(`%${city.toLowerCase()}%`);
  }
  if (status && status !== 'all') {
    conditions.push('d.status = ?');
    params.push(status);
  }
  if (minQuantity && !Number.isNaN(Number(minQuantity))) {
    conditions.push('d.quantity >= ?');
    params.push(Number(minQuantity));
  }
  if (search && search.trim()) {
    conditions.push('(LOWER(d.food_name) LIKE ? OR LOWER(d.pickup_location) LIKE ? OR LOWER(u.organization) LIKE ?)');
    const term = `%${search.trim().toLowerCase()}%`;
    params.push(term, term, term);
  }
  if (mine === 'true' && req.user) {
    conditions.push('d.donor_id = ?');
    params.push(req.user.sub);
  }
  if (expiringSoon === 'true') {
    const fourHoursAhead = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    conditions.push('d.expires_at <= ? AND d.status = ?');
    params.push(fourHoursAhead, 'available');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(`
      SELECT d.*, u.name AS donor_name, u.organization AS donor_organization, u.phone AS donor_phone
      FROM donations d
      JOIN users u ON u.id = d.donor_id
      ${whereClause}
      ORDER BY
        CASE d.status WHEN 'available' THEN 0 WHEN 'requested' THEN 1 WHEN 'approved' THEN 2 WHEN 'assigned' THEN 3 ELSE 4 END,
        d.expires_at ASC
    `)
    .all(...params) as Array<Record<string, unknown>>;

  const refLat = currentUser ? currentUser.lat : 37.7749;
  const refLng = currentUser ? currentUser.lng : -122.4194;
  const nowMs = Date.now();

  const enriched = rows
    .map((row) => {
      const expiresMs = new Date(String(row.expires_at)).getTime();
      const hoursLeft = Math.round(((expiresMs - nowMs) / 3600000) * 10) / 10;
      const distanceKm = haversineKm(refLat, refLng, Number(row.lat), Number(row.lng));
      return {
        ...row,
        hours_remaining: hoursLeft,
        is_expiring_soon: row.status === 'available' && hoursLeft > 0 && hoursLeft <= 4,
        distance_km: distanceKm,
      };
    })
    .filter((item) => {
      if (maxDistanceKm && !Number.isNaN(Number(maxDistanceKm)) && Number(maxDistanceKm) > 0) {
        return item.distance_km <= Number(maxDistanceKm);
      }
      return true;
    });

  res.json({donations: enriched});
});

app.get('/api/donations/:id/qr', requireAuth, async (req: AuthenticatedRequest, res) => {
  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(req.params.id) as
    | {id: string; donor_id: string; qr_code_token: string; food_name: string; status: string}
    | undefined;
  if (!donation) {
    res.status(404).json({error: 'Donation not found.'});
    return;
  }

  const payload = JSON.stringify({
    app: 'SurplusM Go',
    donationId: donation.id,
    token: donation.qr_code_token,
  });

  try {
    const qrDataUrl = await QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      color: {dark: '#0A2E1F', light: '#FFFFFF'},
    });
    res.json({
      donationId: donation.id,
      qrToken: donation.qr_code_token,
      qrDataUrl,
    });
  } catch {
    res.status(500).json({error: 'Unable to generate verification QR code.'});
  }
});

app.post('/api/donations', requireAuth, requireRole(['donor', 'admin']), (req: AuthenticatedRequest, res) => {
  const {
    food_name,
    category,
    quantity,
    unit,
    description,
    image_url,
    prepared_at,
    expires_at,
    pickup_location,
    city,
    pickup_window,
  } = req.body as Record<string, unknown>;

  if (
    typeof food_name !== 'string' ||
    !food_name.trim() ||
    typeof category !== 'string' ||
    !VALID_CATEGORIES.includes(category as FoodCategory) ||
    typeof quantity !== 'number' ||
    quantity <= 0 ||
    typeof unit !== 'string' ||
    !unit.trim() ||
    typeof expires_at !== 'string' ||
    typeof pickup_location !== 'string' ||
    !pickup_location.trim() ||
    typeof pickup_window !== 'string' ||
    !pickup_window.trim()
  ) {
    res.status(400).json({error: 'Please complete all required food donation fields with valid values.'});
    return;
  }

  const expDate = new Date(expires_at);
  if (Number.isNaN(expDate.getTime()) || expDate.getTime() <= Date.now()) {
    res.status(400).json({error: 'Expiry time must be in the future.'});
    return;
  }

  const donor = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRow;
  const {meals, co2Kg} = estimateImpact(category as FoodCategory, quantity, unit.trim());
  const id = `don-${crypto.randomUUID().slice(0, 8)}`;
  const qrToken = `SMG-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomInt(1000, 9999)}`;
  const defaultImages: Record<FoodCategory, string> = {
    'Bakery & Bread': '/src/assets/images/food_artisan_bakery_1796258129777.jpg',
    'Prepared Meals': '/src/assets/images/food_prepared_meals_1796258130166.jpg',
    'Fresh Produce': '/src/assets/images/food_fresh_produce_1796258130180.jpg',
    'Dairy & Deli': '/src/assets/images/food_deli_salads_1796258130782.jpg',
    'Packaged Dry Goods': '/src/assets/images/food_fresh_produce_1796258130180.jpg',
  };

  const finalImage =
    typeof image_url === 'string' && (image_url.startsWith('/api/uploads/') || image_url.startsWith('/src/assets/'))
      ? image_url
      : defaultImages[category as FoodCategory];

  const latOffset = (Math.random() - 0.5) * 0.015;
  const lngOffset = (Math.random() - 0.5) * 0.015;

  db.prepare(`
    INSERT INTO donations (
      id, donor_id, food_name, category, quantity, unit, estimated_meals, co2_saved_kg,
      description, image_url, prepared_at, expires_at, pickup_location, city, lat, lng,
      pickup_window, status, qr_code_token, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'available', ?, ?)
  `).run(
    id,
    donor.id,
    food_name.trim(),
    category,
    quantity,
    unit.trim(),
    meals,
    co2Kg,
    typeof description === 'string' ? description.trim() : '',
    finalImage,
    typeof prepared_at === 'string' && prepared_at ? prepared_at : new Date().toISOString(),
    expDate.toISOString(),
    pickup_location.trim(),
    typeof city === 'string' && city.trim() ? city.trim() : donor.city,
    Math.round((donor.lat + latOffset) * 10000) / 10000,
    Math.round((donor.lng + lngOffset) * 10000) / 10000,
    pickup_window.trim(),
    qrToken,
    new Date().toISOString(),
  );

  // Notify NGOs of new listing (and flag expiry alert if < 4h)
  const hoursRemaining = (expDate.getTime() - Date.now()) / 3600000;
  const ngos = db.prepare(`SELECT id FROM users WHERE role IN ('ngo', 'recipient') AND status = 'active'`).all() as Array<{
    id: string;
  }>;

  for (const target of ngos) {
    createNotification({
      user_id: target.id,
      title: hoursRemaining <= 4 ? 'Urgent Surplus Alert' : 'New Food Donation Available',
      message: `${donor.organization || donor.name} listed ${quantity} ${unit.trim()} of ${food_name.trim()}.`,
      type: hoursRemaining <= 4 ? 'expiry_alert' : 'info',
      related_donation_id: id,
    });
  }

  const created = db.prepare('SELECT * FROM donations WHERE id = ?').get(id);
  res.status(201).json({donation: created});
});

app.patch('/api/donations/:id', requireAuth, requireRole(['donor', 'admin']), (req: AuthenticatedRequest, res) => {
  const existing = db.prepare('SELECT * FROM donations WHERE id = ?').get(req.params.id) as
    | {id: string; donor_id: string; status: string; category: FoodCategory; unit: string}
    | undefined;
  if (!existing) {
    res.status(404).json({error: 'Donation listing not found.'});
    return;
  }
  if (req.user!.role !== 'admin' && existing.donor_id !== req.user!.sub) {
    res.status(403).json({error: 'You can only update your own listings.'});
    return;
  }

  const {food_name, quantity, pickup_window, pickup_location, description, expires_at} = req.body as Record<string, unknown>;
  const nextQty = typeof quantity === 'number' && quantity > 0 ? quantity : undefined;
  const impact = nextQty ? estimateImpact(existing.category, nextQty, existing.unit) : null;

  db.prepare(`
    UPDATE donations
    SET
      food_name = COALESCE(?, food_name),
      quantity = COALESCE(?, quantity),
      estimated_meals = COALESCE(?, estimated_meals),
      co2_saved_kg = COALESCE(?, co2_saved_kg),
      pickup_window = COALESCE(?, pickup_window),
      pickup_location = COALESCE(?, pickup_location),
      description = COALESCE(?, description),
      expires_at = COALESCE(?, expires_at)
    WHERE id = ?
  `).run(
    typeof food_name === 'string' && food_name.trim() ? food_name.trim() : null,
    nextQty ?? null,
    impact ? impact.meals : null,
    impact ? impact.co2Kg : null,
    typeof pickup_window === 'string' && pickup_window.trim() ? pickup_window.trim() : null,
    typeof pickup_location === 'string' && pickup_location.trim() ? pickup_location.trim() : null,
    typeof description === 'string' ? description.trim() : null,
    typeof expires_at === 'string' && !Number.isNaN(new Date(expires_at).getTime()) ? new Date(expires_at).toISOString() : null,
    existing.id,
  );

  const updated = db.prepare('SELECT * FROM donations WHERE id = ?').get(existing.id);
  res.json({donation: updated});
});

app.delete('/api/donations/:id', requireAuth, requireRole(['donor', 'admin']), (req: AuthenticatedRequest, res) => {
  const existing = db.prepare('SELECT * FROM donations WHERE id = ?').get(req.params.id) as
    | {id: string; donor_id: string; status: string}
    | undefined;
  if (!existing) {
    res.status(404).json({error: 'Donation listing not found.'});
    return;
  }
  if (req.user!.role !== 'admin' && existing.donor_id !== req.user!.sub) {
    res.status(403).json({error: 'You can only delete your own listings.'});
    return;
  }
  if (['picked_up', 'delivered'].includes(existing.status)) {
    res.status(400).json({error: 'Completed or in-transit donations cannot be deleted.'});
    return;
  }

  db.prepare('DELETE FROM donations WHERE id = ?').run(existing.id);
  res.json({deleted: true});
});

// Requests & Delivery Workflow
app.get('/api/requests', requireAuth, (req: AuthenticatedRequest, res) => {
  const role = req.user!.role;
  const userId = req.user!.sub;

  let whereClause = '';
  const params: unknown[] = [];

  if (role === 'donor') {
    whereClause = 'WHERE d.donor_id = ?';
    params.push(userId);
  } else if (role === 'ngo' || role === 'recipient') {
    whereClause = 'WHERE r.requester_id = ?';
    params.push(userId);
  } else if (role === 'volunteer') {
    whereClause = `WHERE r.status IN ('approved', 'assigned', 'picked_up', 'completed')`;
  }

  const rows = db
    .prepare(`
      SELECT r.*,
        d.food_name, d.category, d.unit, d.quantity AS donation_quantity, d.image_url,
        d.pickup_location, d.city, d.pickup_window, d.expires_at, d.status AS donation_status,
        d.qr_code_token, d.estimated_meals, d.co2_saved_kg, d.donor_id,
        donor.name AS donor_name, donor.organization AS donor_organization, donor.phone AS donor_phone,
        req_user.name AS requester_name, req_user.organization AS requester_organization, req_user.address AS requester_address, req_user.phone AS requester_phone,
        vol.name AS volunteer_name, vol.organization AS volunteer_organization
      FROM requests r
      JOIN donations d ON d.id = r.donation_id
      JOIN users donor ON donor.id = d.donor_id
      JOIN users req_user ON req_user.id = r.requester_id
      LEFT JOIN users vol ON vol.id = r.volunteer_id
      ${whereClause}
      ORDER BY r.created_at DESC
    `)
    .all(...params);

  res.json({requests: rows});
});

app.post('/api/requests', requireAuth, requireRole(['ngo', 'recipient']), (req: AuthenticatedRequest, res) => {
  const {donation_id, requested_quantity, notes} = req.body as {
    donation_id?: string;
    requested_quantity?: number;
    notes?: string;
  };

  if (!donation_id || typeof requested_quantity !== 'number' || requested_quantity <= 0) {
    res.status(400).json({error: 'Valid donation ID and requested quantity are required.'});
    return;
  }

  const donation = db.prepare('SELECT * FROM donations WHERE id = ?').get(donation_id) as
    | {id: string; donor_id: string; food_name: string; quantity: number; unit: string; status: string}
    | undefined;
  if (!donation) {
    res.status(404).json({error: 'Donation listing not found.'});
    return;
  }
  if (donation.status !== 'available') {
    res.status(400).json({error: 'This donation is no longer available for new requests.'});
    return;
  }
  if (requested_quantity > donation.quantity) {
    res.status(400).json({error: `Requested quantity cannot exceed ${donation.quantity} ${donation.unit}.`});
    return;
  }

  const reqId = `req-${crypto.randomUUID().slice(0, 8)}`;
  const requester = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.sub) as UserRow;

  db.transaction(() => {
    db.prepare(`
      INSERT INTO requests (id, donation_id, requester_id, requester_role, requested_quantity, notes, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
    `).run(
      reqId,
      donation.id,
      requester.id,
      requester.role as 'ngo' | 'recipient',
      requested_quantity,
      typeof notes === 'string' ? notes.trim() : '',
      new Date().toISOString(),
    );
    db.prepare(`UPDATE donations SET status = 'requested' WHERE id = ?`).run(donation.id);
  })();

  createNotification({
    user_id: donation.donor_id,
    title: 'New Food Request Received',
    message: `${requester.organization || requester.name} requested ${requested_quantity} ${donation.unit} of ${donation.food_name}.`,
    type: 'request',
    related_donation_id: donation.id,
  });

  res.status(201).json({requestId: reqId, status: 'pending'});
});

app.post('/api/requests/:id/decide', requireAuth, requireRole(['donor', 'admin']), (req: AuthenticatedRequest, res) => {
  const {decision} = req.body as {decision?: 'approve' | 'reject'};
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({error: 'Decision must be approve or reject.'});
    return;
  }

  const row = db
    .prepare(`
      SELECT r.*, d.donor_id, d.food_name
      FROM requests r
      JOIN donations d ON d.id = r.donation_id
      WHERE r.id = ?
    `)
    .get(req.params.id) as {id: string; donation_id: string; requester_id: string; donor_id: string; food_name: string; status: string} | undefined;

  if (!row) {
    res.status(404).json({error: 'Request not found.'});
    return;
  }
  if (req.user!.role !== 'admin' && row.donor_id !== req.user!.sub) {
    res.status(403).json({error: 'Only the listing donor can approve or reject this request.'});
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({error: 'Only pending requests can be decided.'});
    return;
  }

  db.transaction(() => {
    if (decision === 'approve') {
      db.prepare(`UPDATE requests SET status = 'approved' WHERE id = ?`).run(row.id);
      db.prepare(`UPDATE donations SET status = 'approved' WHERE id = ?`).run(row.donation_id);
    } else {
      db.prepare(`UPDATE requests SET status = 'rejected' WHERE id = ?`).run(row.id);
      db.prepare(`UPDATE donations SET status = 'available' WHERE id = ?`).run(row.donation_id);
    }
  })();

  createNotification({
    user_id: row.requester_id,
    title: decision === 'approve' ? 'Request Approved' : 'Request Declined',
    message:
      decision === 'approve'
        ? `Your request for ${row.food_name} was approved. A QR verification code is ready for pickup.`
        : `Your request for ${row.food_name} was declined by the donor.`,
    type: 'request',
    related_donation_id: row.donation_id,
  });

  if (decision === 'approve') {
    const volunteers = db.prepare(`SELECT id FROM users WHERE role = 'volunteer' AND status = 'active'`).all() as Array<{id: string}>;
    for (const v of volunteers) {
      createNotification({
        user_id: v.id,
        title: 'Pickup Task Ready',
        message: `${row.food_name} has been approved and is ready for volunteer pickup dispatch.`,
        type: 'delivery',
        related_donation_id: row.donation_id,
      });
    }
  }

  res.json({status: decision === 'approve' ? 'approved' : 'rejected'});
});

app.post('/api/requests/:id/claim-delivery', requireAuth, requireRole(['volunteer', 'admin']), (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(`
      SELECT r.*, d.donor_id, d.food_name
      FROM requests r
      JOIN donations d ON d.id = r.donation_id
      WHERE r.id = ?
    `)
    .get(req.params.id) as {id: string; donation_id: string; requester_id: string; donor_id: string; food_name: string; status: string} | undefined;

  if (!row) {
    res.status(404).json({error: 'Pickup task not found.'});
    return;
  }
  if (row.status !== 'approved') {
    res.status(400).json({error: 'Only approved requests can be claimed for delivery.'});
    return;
  }

  db.transaction(() => {
    db.prepare(`UPDATE requests SET status = 'assigned', volunteer_id = ? WHERE id = ?`).run(req.user!.sub, row.id);
    db.prepare(`UPDATE donations SET status = 'assigned' WHERE id = ?`).run(row.donation_id);
  })();

  createNotification({
    user_id: row.donor_id,
    title: 'Volunteer Assigned for Pickup',
    message: `${req.user!.name} accepted the pickup assignment for ${row.food_name}.`,
    type: 'delivery',
    related_donation_id: row.donation_id,
  });
  createNotification({
    user_id: row.requester_id,
    title: 'Volunteer En Route',
    message: `${req.user!.name} is assigned to pick up and deliver ${row.food_name}.`,
    type: 'delivery',
    related_donation_id: row.donation_id,
  });

  res.json({status: 'assigned'});
});

app.post('/api/requests/:id/verify-qr', requireAuth, requireRole(['volunteer', 'donor', 'admin']), (req: AuthenticatedRequest, res) => {
  const {qrToken} = req.body as {qrToken?: string};
  const row = db
    .prepare(`
      SELECT r.*, d.donor_id, d.food_name, d.qr_code_token
      FROM requests r
      JOIN donations d ON d.id = r.donation_id
      WHERE r.id = ?
    `)
    .get(req.params.id) as
    | {
        id: string;
        donation_id: string;
        requester_id: string;
        donor_id: string;
        volunteer_id: string | null;
        food_name: string;
        qr_code_token: string;
        status: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({error: 'Pickup record not found.'});
    return;
  }
  if (!['approved', 'assigned'].includes(row.status)) {
    res.status(400).json({error: 'This pickup cannot be verified in its current status.'});
    return;
  }

  let submittedToken = (qrToken || '').trim();
  if (submittedToken.startsWith('{')) {
    try {
      const parsed = JSON.parse(submittedToken) as {token?: string};
      if (parsed.token) submittedToken = parsed.token.trim();
    } catch {
      // treat as raw token
    }
  }

  if (!submittedToken || submittedToken.toUpperCase() !== row.qr_code_token.toUpperCase()) {
    res.status(400).json({error: 'QR verification code does not match this donation.'});
    return;
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(`
      UPDATE requests
      SET status = 'picked_up',
          volunteer_id = COALESCE(volunteer_id, ?),
          pickup_verified_at = ?
      WHERE id = ?
    `).run(req.user!.sub, now, row.id);
    db.prepare(`UPDATE donations SET status = 'picked_up' WHERE id = ?`).run(row.donation_id);
  })();

  createNotification({
    user_id: row.requester_id,
    title: 'Pickup Verified via QR',
    message: `${row.food_name} has been verified at pickup and is now in transit to you.`,
    type: 'delivery',
    related_donation_id: row.donation_id,
  });

  res.json({status: 'picked_up', pickup_verified_at: now});
});

app.post('/api/requests/:id/deliver', requireAuth, requireRole(['volunteer', 'ngo', 'recipient', 'admin']), (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(`
      SELECT r.*, d.donor_id, d.food_name, d.estimated_meals, d.co2_saved_kg
      FROM requests r
      JOIN donations d ON d.id = r.donation_id
      WHERE r.id = ?
    `)
    .get(req.params.id) as
    | {
        id: string;
        donation_id: string;
        requester_id: string;
        donor_id: string;
        food_name: string;
        estimated_meals: number;
        co2_saved_kg: number;
        status: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({error: 'Delivery record not found.'});
    return;
  }
  if (!['assigned', 'picked_up', 'approved'].includes(row.status)) {
    res.status(400).json({error: 'Only active pickups can be marked delivered.'});
    return;
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(`
      UPDATE requests
      SET status = 'completed',
          pickup_verified_at = COALESCE(pickup_verified_at, ?),
          delivered_at = ?
      WHERE id = ?
    `).run(now, now, row.id);
    db.prepare(`UPDATE donations SET status = 'delivered' WHERE id = ?`).run(row.donation_id);
  })();

  createNotification({
    user_id: row.donor_id,
    title: 'Donation Delivered Successfully',
    message: `${row.food_name} reached the community (~${row.estimated_meals} meals, ${row.co2_saved_kg} kg CO₂ saved).`,
    type: 'delivery',
    related_donation_id: row.donation_id,
  });

  res.json({status: 'completed', delivered_at: now});
});

app.post('/api/requests/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db.prepare('SELECT * FROM requests WHERE id = ?').get(req.params.id) as
    | {id: string; donation_id: string; requester_id: string; status: string}
    | undefined;
  if (!row) {
    res.status(404).json({error: 'Request not found.'});
    return;
  }
  if (req.user!.role !== 'admin' && row.requester_id !== req.user!.sub) {
    res.status(403).json({error: 'You can only cancel your own requests.'});
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({error: 'Only pending requests can be cancelled.'});
    return;
  }

  db.transaction(() => {
    db.prepare(`UPDATE requests SET status = 'cancelled' WHERE id = ?`).run(row.id);
    db.prepare(`UPDATE donations SET status = 'available' WHERE id = ?`).run(row.donation_id);
  })();

  res.json({status: 'cancelled'});
});

// Notifications
app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const items = db
    .prepare(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 30
    `)
    .all(req.user!.sub);
  const unread = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user!.sub) as {count: number};
  res.json({notifications: items, unreadCount: unread.count});
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.sub);
  res.json({ok: true});
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.sub);
  res.json({ok: true});
});

// Analytics & Impact Reporting
app.get('/api/analytics', requireAuth, (_req, res) => {
  refreshExpiries();

  const summary = db
    .prepare(`
      SELECT
        COUNT(*) AS total_donations,
        COUNT(CASE WHEN status = 'available' THEN 1 END) AS available_count,
        COUNT(CASE WHEN status IN ('requested', 'approved', 'assigned', 'picked_up') THEN 1 END) AS active_pipeline_count,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered_count,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN estimated_meals ELSE 0 END), 0) AS meals_saved,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN co2_saved_kg ELSE 0 END), 0) AS co2_saved_kg,
        COALESCE(SUM(estimated_meals), 0) AS total_meals_pledged,
        COALESCE(SUM(co2_saved_kg), 0) AS total_co2_potential_kg
      FROM donations
    `)
    .get();

  const byCategory = db
    .prepare(`
      SELECT
        category,
        COUNT(*) AS listings,
        COALESCE(SUM(estimated_meals), 0) AS meals,
        COALESCE(SUM(co2_saved_kg), 0) AS co2_kg
      FROM donations
      GROUP BY category
      ORDER BY meals DESC
    `)
    .all();

  const byStatus = db
    .prepare(`
      SELECT status, COUNT(*) AS count
      FROM donations
      GROUP BY status
    `)
    .all();

  const dailyRows = db
    .prepare(`
      SELECT
        substr(created_at, 1, 10) AS day,
        COALESCE(SUM(estimated_meals), 0) AS meals,
        COALESCE(SUM(co2_saved_kg), 0) AS co2_kg,
        COUNT(*) AS donations
      FROM donations
      GROUP BY substr(created_at, 1, 10)
      ORDER BY day ASC
    `)
    .all();

  const topDonors = db
    .prepare(`
      SELECT u.organization, u.name, COUNT(d.id) AS donations,
             COALESCE(SUM(d.estimated_meals), 0) AS meals,
             COALESCE(SUM(d.co2_saved_kg), 0) AS co2_kg
      FROM users u
      JOIN donations d ON d.donor_id = u.id
      GROUP BY u.id
      ORDER BY meals DESC
      LIMIT 5
    `)
    .all();

  res.json({summary, byCategory, byStatus, dailyRows, topDonors});
});

// Admin Management Endpoints
app.get('/api/admin/overview', requireAuth, requireRole(['admin']), (_req, res) => {
  refreshExpiries();
  const users = db
    .prepare(`
      SELECT
        COUNT(*) AS total_users,
        COUNT(CASE WHEN role = 'donor' THEN 1 END) AS donors,
        COUNT(CASE WHEN role = 'ngo' THEN 1 END) AS ngos,
        COUNT(CASE WHEN role = 'volunteer' THEN 1 END) AS volunteers,
        COUNT(CASE WHEN role = 'recipient' THEN 1 END) AS recipients
      FROM users
    `)
    .get();

  const donations = db
    .prepare(`
      SELECT
        COUNT(*) AS total_donations,
        COUNT(CASE WHEN status = 'available' THEN 1 END) AS available,
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS completed,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN estimated_meals ELSE 0 END), 0) AS meals_rescued,
        COALESCE(SUM(CASE WHEN status = 'delivered' THEN co2_saved_kg ELSE 0 END), 0) AS co2_saved_kg
      FROM donations
    `)
    .get();

  const requests = db
    .prepare(`
      SELECT
        COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_requests,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_requests
      FROM requests
    `)
    .get();

  res.json({users, donations, requests});
});

app.get('/api/admin/users', requireAuth, requireRole(['admin']), (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as UserRow[];
  res.json({users: rows.map(toSafeUser)});
});

app.patch('/api/admin/users/:id', requireAuth, requireRole(['admin']), (req: AuthenticatedRequest, res) => {
  const {status, role} = req.body as {status?: 'active' | 'suspended'; role?: UserRole};
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as UserRow | undefined;
  if (!target) {
    res.status(404).json({error: 'User not found.'});
    return;
  }
  if (target.id === req.user!.sub && status === 'suspended') {
    res.status(400).json({error: 'You cannot suspend your own administrator account.'});
    return;
  }

  const nextStatus = status === 'active' || status === 'suspended' ? status : target.status;
  const nextRole =
    role && ['admin', 'donor', 'ngo', 'volunteer', 'recipient'].includes(role) ? role : target.role;

  db.prepare('UPDATE users SET status = ?, role = ? WHERE id = ?').run(nextStatus, nextRole, target.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as UserRow;
  res.json({user: toSafeUser(updated)});
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SurplusM Go server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
