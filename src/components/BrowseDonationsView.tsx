import {useCallback, useEffect, useState} from 'react';
import {
  Search,
  MapPin,
  Clock,
  AlertTriangle,
  QrCode,
  CheckCircle2,
  X,
} from 'lucide-react';
import {apiRequest} from '../api';
import {FoodImage} from './FoodImage';
import {StatusLabel, formatExpiryCountdown} from './StatusLabel';
import {QrModal} from './QrModal';
import type {Donation, FoodCategory, FoodRequest, UserProfile} from '../types';

interface BrowseDonationsViewProps {
  token: string;
  user: UserProfile;
  onNotificationsChanged: () => void;
}

const CATEGORIES: Array<'all' | FoodCategory> = [
  'all',
  'Prepared Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Dairy & Deli',
  'Packaged Dry Goods',
];

export function BrowseDonationsView({token, user, onNotificationsChanged}: BrowseDonationsViewProps) {
  const [tab, setTab] = useState<'browse' | 'requests'>('browse');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | FoodCategory>('all');
  const [minQty, setMinQty] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [expiringOnly, setExpiringOnly] = useState(false);

  // Request modal
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [reqQuantity, setReqQuantity] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [qrModal, setQrModal] = useState<{donationId: string; foodName: string} | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({status: 'available'});
      if (category !== 'all') qs.set('category', category);
      if (search.trim()) qs.set('search', search.trim());
      if (minQty.trim()) qs.set('minQuantity', minQty.trim());
      if (maxDistance) qs.set('maxDistanceKm', maxDistance);
      if (expiringOnly) qs.set('expiringSoon', 'true');

      const [donRes, reqRes] = await Promise.all([
        apiRequest<{donations: Donation[]}>(`/api/donations?${qs.toString()}`, {token}),
        apiRequest<{requests: FoodRequest[]}>('/api/requests', {token}),
      ]);
      setDonations(donRes.donations);
      setRequests(reqRes.requests);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load available food.');
    } finally {
      setLoading(false);
    }
  }, [token, category, search, minQty, maxDistance, expiringOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openRequestModal(d: Donation) {
    setSelectedDonation(d);
    setReqQuantity(String(user.role === 'ngo' ? d.quantity : Math.min(10, d.quantity)));
    setReqNotes('');
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDonation) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest('/api/requests', {
        method: 'POST',
        token,
        body: {
          donation_id: selectedDonation.id,
          requested_quantity: Number(reqQuantity),
          notes: reqNotes,
        },
      });
      setBanner(`Request submitted for ${selectedDonation.food_name}. Waiting for donor approval.`);
      setSelectedDonation(null);
      setTab('requests');
      await loadData();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelRequest(reqId: string) {
    try {
      await apiRequest(`/api/requests/${reqId}/cancel`, {method: 'POST', token});
      setBanner('Request cancelled and lot returned to available pool.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    }
  }

  async function handleConfirmReceipt(reqId: string) {
    try {
      await apiRequest(`/api/requests/${reqId}/deliver`, {method: 'POST', token});
      setBanner('Receipt confirmed. Food impact has been logged.');
      await loadData();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm receipt.');
    }
  }

  const urgentListings = donations.filter((d) => d.is_expiring_soon);
  const activeReqs = requests.filter((r) => ['pending', 'approved', 'assigned', 'picked_up'].includes(r.status));
  const completedReqs = requests.filter((r) => r.status === 'completed');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">
            {user.role === 'ngo' ? 'NGO Surplus Intake & Claims' : 'Nearby Available Food'}
          </h2>
          <p className="text-sm text-[#4B6358] mt-1">
            {user.role === 'ngo'
              ? 'Search verified donor surplus by proximity, category, and expiry urgency.'
              : 'Discover fresh surplus food nearby, submit pickup requests, and track your status.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EDF3EF] rounded-lg w-fit shrink-0">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'browse' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
            }`}
          >
            Available Food ({donations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              tab === 'requests' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
            }`}
          >
            My Requests ({requests.length})
          </button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Available Near You</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">{donations.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Expiring Within 4h</p>
          <p className="font-display text-3xl font-bold text-[#B45309] tabular-nums mt-1.5">{urgentListings.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Active Requests</p>
          <p className="font-display text-3xl font-bold text-[#15803D] tabular-nums mt-1.5">{activeReqs.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Completed Pickups</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">{completedReqs.length}</p>
        </div>
      </div>

      {banner && (
        <div className="p-3.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center justify-between">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]" role="alert">
          {error}
        </div>
      )}

      {tab === 'browse' && (
        <div className="space-y-5">
          {urgentListings.length > 0 && (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm text-[#92400E]">
                <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
                <span>
                  <strong className="font-semibold">{urgentListings.length} priority lot(s)</strong> expire in under 4 hours and need immediate claim.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExpiringOnly((v) => !v)}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#FCD34D] text-[#92400E] rounded-lg whitespace-nowrap shrink-0"
              >
                {expiringOnly ? 'Show All' : 'Filter Urgent'}
              </button>
            </div>
          )}

          {/* Filter Toolbar */}
          <div className="bg-white border border-[#DCE5DF] rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2 relative">
                <Search className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by food name, donor, or street..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>
              <div>
                <select
                  value={maxDistance}
                  onChange={(e) => setMaxDistance(e.target.value)}
                  aria-label="Filter by maximum distance"
                  className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg bg-white focus:border-[#15803D] focus:outline-none"
                >
                  <option value="">All Distances</option>
                  <option value="2">Within 2 km</option>
                  <option value="5">Within 5 km</option>
                  <option value="15">Within 15 km</option>
                </select>
              </div>
              <div>
                <input
                  type="number"
                  min="1"
                  value={minQty}
                  onChange={(e) => setMinQty(e.target.value)}
                  placeholder="Min quantity..."
                  className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    category === c
                      ? 'bg-[#0A2E1F] text-white'
                      : 'bg-[#F1F6F3] text-[#3D574B] hover:bg-[#E2EAE4]'
                  }`}
                >
                  {c === 'all' ? 'All Categories' : c}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-80 bg-white border border-[#DCE5DF] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : donations.length === 0 ? (
            <div className="bg-white border border-[#DCE5DF] rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-[#0A2E1F]">No available surplus matches your filters</p>
              <p className="text-xs text-[#526B5F] mt-1">Try widening your distance or clearing category filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {donations.map((d) => {
                const exp = formatExpiryCountdown(d.expires_at);
                return (
                  <article
                    key={d.id}
                    className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-[#ECF4EF] overflow-hidden">
                        <FoodImage src={d.image_url} alt={d.food_name} className="w-full h-full object-cover" />
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#526B5F]">
                          <span>{d.category}</span>
                          <span className="font-mono font-semibold text-[#0A2E1F] tabular-nums">
                            {d.distance_km !== undefined ? `${d.distance_km} km away` : d.city}
                          </span>
                        </div>

                        <h3 className="font-display text-lg font-semibold text-[#0A2E1F] mt-1.5">
                          {d.food_name}
                        </h3>
                        <p className="text-xs font-medium text-[#15803D] mt-0.5">
                          {d.donor_organization || d.donor_name}
                        </p>
                        {d.description && (
                          <p className="text-xs text-[#4B6358] mt-2 line-clamp-2">{d.description}</p>
                        )}

                        <div className="mt-4 pt-3 border-t border-[#E6EDE8] space-y-1.5 text-xs text-[#4B6358]">
                          <div className="flex items-center justify-between">
                            <span>Quantity Available</span>
                            <span className="font-mono font-semibold text-[#0A2E1F] tabular-nums">
                              {d.quantity} {d.unit} (~{d.estimated_meals} meals)
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                            <span className="truncate">{d.pickup_location}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                            <span className={exp.urgent ? 'font-semibold text-[#B45309]' : ''}>
                              {exp.text} · {d.pickup_window}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pb-5">
                      <button
                        type="button"
                        onClick={() => openRequestModal(d)}
                        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                      >
                        Request Food Lot
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EDE8]">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              Submitted Requests & Delivery History
            </h3>
          </div>
          {requests.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-[#0A2E1F]">No requests submitted yet</p>
              <p className="text-xs text-[#526B5F] mt-1">Browse available listings to request surplus food.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#E6EDE8]">
              {requests.map((r) => (
                <div key={r.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#526B5F]">
                      <StatusLabel status={r.status} />
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {r.requested_quantity} {r.unit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Donor: {r.donor_organization || r.donor_name}</span>
                    </div>
                    <h4 className="text-base font-semibold text-[#0A2E1F]">{r.food_name}</h4>
                    <p className="text-xs text-[#4B6358]">
                      Pickup: {r.pickup_location} · {r.pickup_window}
                    </p>
                    {r.volunteer_name && (
                      <p className="text-xs text-[#15803D] font-medium">
                        Courier Assigned: {r.volunteer_name}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {['approved', 'assigned', 'picked_up'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => setQrModal({donationId: r.donation_id, foodName: r.food_name})}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0A2E1F] bg-[#ECF4EF] hover:bg-[#DCEAE2] rounded-lg transition-colors"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Pickup QR Code</span>
                      </button>
                    )}
                    {['approved', 'assigned', 'picked_up'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => handleConfirmReceipt(r.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Received</span>
                      </button>
                    )}
                    {r.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancelRequest(r.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Request Food Modal */}
      {selectedDonation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2E1F]/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="req-modal-title"
        >
          <div className="w-full max-w-md bg-white border border-[#DCE5DF] rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6EDE8]">
              <h3 id="req-modal-title" className="font-display text-lg font-semibold text-[#0A2E1F]">
                Request Surplus Food
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
                className="p-1.5 rounded-lg text-[#4B6358] hover:bg-[#F1F6F3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitRequest} className="p-6 space-y-4">
              <div className="p-3.5 bg-[#F8FAF9] border border-[#E6EDE8] rounded-lg">
                <p className="text-sm font-semibold text-[#0A2E1F]">{selectedDonation.food_name}</p>
                <p className="text-xs text-[#526B5F] mt-0.5">
                  Available: {selectedDonation.quantity} {selectedDonation.unit} · {selectedDonation.pickup_location}
                </p>
              </div>

              <div>
                <label htmlFor="req-qty" className="block text-xs font-semibold text-[#344E41] mb-1">
                  Requested Quantity ({selectedDonation.unit})
                </label>
                <input
                  id="req-qty"
                  type="number"
                  min="1"
                  max={selectedDonation.quantity}
                  required
                  value={reqQuantity}
                  onChange={(e) => setReqQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="req-notes" className="block text-xs font-semibold text-[#344E41] mb-1">
                  Pickup Notes / Vehicle Info
                </label>
                <textarea
                  id="req-notes"
                  rows={3}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Share estimated pickup time or insulated transport details..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedDonation(null)}
                  className="px-4 py-2 text-sm font-medium text-[#4B6358] hover:bg-[#F1F6F3] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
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
