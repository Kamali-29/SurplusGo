import {useCallback, useEffect, useState} from 'react';
import {
  Plus,
  Upload,
  QrCode,
  Pencil,
  Trash2,
  Check,
  X,
  AlertTriangle,
  Clock,
  MapPin,
} from 'lucide-react';
import {apiRequest} from '../api';
import {FoodImage} from './FoodImage';
import {StatusLabel, formatExpiryCountdown} from './StatusLabel';
import {QrModal} from './QrModal';
import type {Donation, FoodCategory, FoodRequest, UserProfile} from '../types';

interface DonorViewProps {
  token: string;
  user: UserProfile;
  onNotificationsChanged: () => void;
}

const CATEGORIES: FoodCategory[] = [
  'Prepared Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Dairy & Deli',
  'Packaged Dry Goods',
];

const PRESET_IMAGES = [
  {label: 'Bakery & Bread', url: '/src/assets/images/food_artisan_bakery_1796258129777.jpg'},
  {label: 'Prepared Meals', url: '/src/assets/images/food_prepared_meals_1796258130166.jpg'},
  {label: 'Fresh Produce', url: '/src/assets/images/food_fresh_produce_1796258130180.jpg'},
  {label: 'Deli & Salads', url: '/src/assets/images/food_deli_salads_1796258130782.jpg'},
];

function defaultDatetimeLocal(hoursAhead: number): string {
  const dt = new Date(Date.now() + hoursAhead * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(
    dt.getMinutes(),
  )}`;
}

export function DonorView({token, user, onNotificationsChanged}: DonorViewProps) {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Form modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Prepared Meals');
  const [quantity, setQuantity] = useState('25');
  const [unit, setUnit] = useState('servings');
  const [preparedAt, setPreparedAt] = useState(() => defaultDatetimeLocal(-1));
  const [expiresAt, setExpiresAt] = useState(() => defaultDatetimeLocal(6));
  const [pickupLocation, setPickupLocation] = useState(user.address || '');
  const [city, setCity] = useState(user.city || 'San Francisco');
  const [pickupWindow, setPickupWindow] = useState('Today, 5:00 PM - 8:00 PM');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState(PRESET_IMAGES[1].url);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const [qrModal, setQrModal] = useState<{donationId: string; foodName: string} | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [donRes, reqRes] = await Promise.all([
        apiRequest<{donations: Donation[]}>('/api/donations?mine=true', {token}),
        apiRequest<{requests: FoodRequest[]}>('/api/requests', {token}),
      ]);
      setDonations(donRes.donations);
      setRequests(reqRes.requests);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load donor workspace.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreateModal() {
    setEditingId(null);
    setFoodName('');
    setCategory('Prepared Meals');
    setQuantity('30');
    setUnit('servings');
    setPreparedAt(defaultDatetimeLocal(-1));
    setExpiresAt(defaultDatetimeLocal(6));
    setPickupLocation(user.address || '442 Valencia St, Loading Bay');
    setCity(user.city || 'San Francisco');
    setPickupWindow('Today, 5:00 PM - 8:30 PM');
    setDescription('');
    setImageUrl(PRESET_IMAGES[1].url);
    setShowModal(true);
  }

  function openEditModal(d: Donation) {
    setEditingId(d.id);
    setFoodName(d.food_name);
    setCategory(d.category);
    setQuantity(String(d.quantity));
    setUnit(d.unit);
    setPreparedAt(d.prepared_at.slice(0, 16));
    setExpiresAt(d.expires_at.slice(0, 16));
    setPickupLocation(d.pickup_location);
    setCity(d.city);
    setPickupWindow(d.pickup_window);
    setDescription(d.description);
    setImageUrl(d.image_url);
    setShowModal(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setError('Image must be smaller than 3 MB.');
      return;
    }
    setUploadingImage(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest<{imageUrl: string}>('/api/uploads', {
        method: 'POST',
        token,
        body: {dataUrl},
      });
      setImageUrl(res.imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveDonation(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        food_name: foodName,
        category,
        quantity: Number(quantity),
        unit,
        prepared_at: new Date(preparedAt).toISOString(),
        expires_at: new Date(expiresAt).toISOString(),
        pickup_location: pickupLocation,
        city,
        pickup_window: pickupWindow,
        description,
        image_url: imageUrl,
      };
      if (editingId) {
        await apiRequest(`/api/donations/${editingId}`, {method: 'PATCH', token, body: payload});
        setBannerMsg('Surplus listing updated.');
      } else {
        await apiRequest('/api/donations', {method: 'POST', token, body: payload});
        setBannerMsg('Surplus food listing published and nearby NGOs notified.');
      }
      setShowModal(false);
      await loadData();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save listing.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/api/donations/${id}`, {method: 'DELETE', token});
      setBannerMsg('Donation listing removed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove listing.');
    }
  }

  async function handleRequestDecision(requestId: string, decision: 'approve' | 'reject') {
    try {
      await apiRequest(`/api/requests/${requestId}/decide`, {
        method: 'POST',
        token,
        body: {decision},
      });
      setBannerMsg(
        decision === 'approve'
          ? 'Request approved. Pickup QR code is ready and volunteers have been alerted.'
          : 'Request declined; listing returned to available status.',
      );
      await loadData();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const activeListings = donations.filter((d) => ['available', 'requested', 'approved', 'assigned', 'picked_up'].includes(d.status));
  const deliveredMeals = donations
    .filter((d) => d.status === 'delivered')
    .reduce((acc, d) => acc + d.estimated_meals, 0);
  const co2Saved = donations
    .filter((d) => d.status === 'delivered')
    .reduce((acc, d) => acc + d.co2_saved_kg, 0);
  const urgentCount = donations.filter((d) => d.is_expiring_soon).length;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">
            Donor Operations — {user.organization || user.name}
          </h2>
          <p className="text-sm text-[#4B6358] mt-1">
            Publish surplus food, approve NGO or recipient claims, and verify handoffs with QR codes.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Surplus Food</span>
        </button>
      </div>

      {bannerMsg && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center justify-between">
          <span>{bannerMsg}</span>
          <button type="button" onClick={() => setBannerMsg(null)} className="text-[#065F46] hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]" role="alert">
          {error}
        </div>
      )}

      {urgentCount > 0 && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center gap-3 text-sm text-[#92400E]">
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
          <span>
            <strong className="font-semibold">{urgentCount} active listing(s)</strong> expire within 4 hours. Priority alerts have been sent to nearby charities.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Active Surplus Lots</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">{activeListings.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Pending Approvals</p>
          <p className="font-display text-3xl font-bold text-[#B45309] tabular-nums mt-1.5">{pendingRequests.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Meals Delivered</p>
          <p className="font-display text-3xl font-bold text-[#15803D] tabular-nums mt-1.5">{deliveredMeals}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">CO₂ Prevented</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {Math.round(co2Saved * 10) / 10} kg
          </p>
        </div>
      </div>

      {/* Pending Requests Approval Queue */}
      {pendingRequests.length > 0 && (
        <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EDE8] flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              Incoming Food Requests ({pendingRequests.length})
            </h3>
          </div>
          <div className="divide-y divide-[#E6EDE8]">
            {pendingRequests.map((reqItem) => (
              <div key={reqItem.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#526B5F]">
                    <span className="font-semibold text-[#0A2E1F]">
                      {reqItem.requester_organization || reqItem.requester_name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{reqItem.requester_role}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Requested {reqItem.requested_quantity} {reqItem.unit}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#0A2E1F] mt-1">{reqItem.food_name}</p>
                  {reqItem.notes && <p className="text-xs text-[#4B6358] mt-1">"{reqItem.notes}"</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRequestDecision(reqItem.id, 'reject')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDecision(reqItem.id, 'approve')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve Request</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Donor Listings & History Table */}
      <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6EDE8] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
            My Surplus Listings & Donation History
          </h3>
          <span className="text-xs text-[#526B5F] tabular-nums">{donations.length} total listings</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#526B5F]">Loading your surplus listings...</div>
        ) : donations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-[#0A2E1F]">No surplus food listed yet</p>
            <p className="text-xs text-[#526B5F] mt-1">
              Publish your first surplus lot so nearby NGOs and volunteers can schedule a rescue pickup.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg"
            >
              Add First Listing
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6EDE8] bg-[#F8FAF9] text-xs font-semibold text-[#526B5F]">
                  <th className="py-3 px-5">Food Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4">Expiry / Window</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDE8] text-sm">
                {donations.map((d) => {
                  const exp = formatExpiryCountdown(d.expires_at);
                  return (
                    <tr key={d.id} className="hover:bg-[#F8FAF9]">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-10 rounded-md overflow-hidden border border-[#E2EAE4] shrink-0">
                            <FoodImage src={d.image_url} alt={d.food_name} className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <p className="font-semibold text-[#0A2E1F]">{d.food_name}</p>
                            <p className="text-xs text-[#526B5F] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" />
                              <span>{d.pickup_location}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4B6358] whitespace-nowrap">{d.category}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {d.quantity} {d.unit}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <div className={`flex items-center gap-1 font-medium ${exp.urgent ? 'text-[#B45309]' : 'text-[#4B6358]'}`}>
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>{d.status === 'delivered' ? 'Delivered' : exp.text}</span>
                        </div>
                        <p className="text-[11px] text-[#647D70] mt-0.5">{d.pickup_window}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusLabel status={d.status} />
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQrModal({donationId: d.id, foodName: d.food_name})}
                            className="p-2 text-[#15803D] hover:bg-[#ECF4EF] rounded-lg transition-colors"
                            title="View Pickup QR Code"
                            aria-label={`View QR code for ${d.food_name}`}
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          {['available', 'requested'].includes(d.status) && (
                            <button
                              type="button"
                              onClick={() => openEditModal(d)}
                              className="p-2 text-[#4B6358] hover:bg-[#F1F6F3] rounded-lg transition-colors"
                              title="Edit Listing"
                              aria-label={`Edit ${d.food_name}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {!['picked_up', 'delivered'].includes(d.status) && (
                            <button
                              type="button"
                              onClick={() => handleDelete(d.id)}
                              className="p-2 text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                              title="Delete Listing"
                              aria-label={`Delete ${d.food_name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add/Edit Listing Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2E1F]/50 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="donor-modal-title"
        >
          <div className="w-full max-w-2xl bg-white border border-[#DCE5DF] rounded-xl shadow-xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6EDE8]">
              <h3 id="donor-modal-title" className="font-display text-lg font-semibold text-[#0A2E1F]">
                {editingId ? 'Edit Surplus Listing' : 'Publish Surplus Food Listing'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-[#4B6358] hover:bg-[#F1F6F3]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDonation} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="don-name" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Food Name
                  </label>
                  <input
                    id="don-name"
                    type="text"
                    required
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    placeholder="e.g. Fresh Sourdough & Pastries"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="don-cat" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Category
                  </label>
                  <select
                    id="don-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FoodCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg bg-white focus:border-[#15803D] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="don-qty" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Quantity
                  </label>
                  <input
                    id="don-qty"
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="don-unit" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Unit
                  </label>
                  <select
                    id="don-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg bg-white focus:border-[#15803D] focus:outline-none"
                  >
                    <option value="servings">servings</option>
                    <option value="kg">kg</option>
                    <option value="boxes">boxes</option>
                    <option value="loaves">loaves</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="don-window" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Pickup Timing Window
                  </label>
                  <input
                    id="don-window"
                    type="text"
                    required
                    value={pickupWindow}
                    onChange={(e) => setPickupWindow(e.target.value)}
                    placeholder="Today, 5:00 PM - 8:00 PM"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="don-prep" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Preparation Time
                  </label>
                  <input
                    id="don-prep"
                    type="datetime-local"
                    value={preparedAt}
                    onChange={(e) => setPreparedAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="don-exp" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Expiry / Safe-By Time
                  </label>
                  <input
                    id="don-exp"
                    type="datetime-local"
                    required
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="don-loc" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Pickup Address & Instructions
                  </label>
                  <input
                    id="don-loc"
                    type="text"
                    required
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    placeholder="442 Valencia St, Rear Loading Bay"
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="don-city" className="block text-xs font-semibold text-[#344E41] mb-1">
                    City
                  </label>
                  <input
                    id="don-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="don-desc" className="block text-xs font-semibold text-[#344E41] mb-1">
                  Food Description & Storage Notes
                </label>
                <textarea
                  id="don-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Allergens, packaging format, refrigeration status..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>

              {/* Image Upload & Preset Selection */}
              <div className="p-4 bg-[#F8FAF9] border border-[#E2EAE4] rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#0A2E1F]">Food Photo</p>
                    <p className="text-[11px] text-[#526B5F]">Upload PNG, JPEG, or WebP (max 3 MB) or pick a preset.</p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0A2E1F] bg-white border border-[#CBD8D0] hover:border-[#15803D] rounded-lg cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {PRESET_IMAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setImageUrl(p.url)}
                      className={`rounded-lg overflow-hidden border-2 transition-colors ${
                        imageUrl === p.url ? 'border-[#15803D]' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="aspect-[4/3]">
                        <FoodImage src={p.url} alt={p.label} className="w-full h-full object-cover" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6EDE8]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-[#4B6358] hover:bg-[#F1F6F3] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrModal && (
        <QrModal
          donationId={qrModal.donationId}
          foodName={qrModal.foodName}
          mode="view"
          token={token}
          onClose={() => setQrModal(null)}
        />
      )}
    </div>
  );
}
