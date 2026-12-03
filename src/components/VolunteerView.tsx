import {useCallback, useEffect, useState} from 'react';
import {Truck, MapPin, Phone, QrCode, CheckCircle2, Clock} from 'lucide-react';
import {apiRequest} from '../api';
import {StatusLabel} from './StatusLabel';
import {QrModal} from './QrModal';
import type {FoodRequest, UserProfile} from '../types';

interface VolunteerViewProps {
  token: string;
  user: UserProfile;
  onNotificationsChanged: () => void;
}

export function VolunteerView({token, user, onNotificationsChanged}: VolunteerViewProps) {
  const [tasks, setTasks] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [verifyModal, setVerifyModal] = useState<{
    donationId: string;
    requestId: string;
    foodName: string;
  } | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{requests: FoodRequest[]}>('/api/requests', {token});
      setTasks(res.requests);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load volunteer dispatch board.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function acceptAssignment(requestId: string) {
    try {
      await apiRequest(`/api/requests/${requestId}/claim-delivery`, {method: 'POST', token});
      setBanner('Delivery assignment accepted. Proceed to donor pickup and verify QR code.');
      await loadTasks();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept delivery.');
    }
  }

  async function markDelivered(requestId: string) {
    try {
      await apiRequest(`/api/requests/${requestId}/deliver`, {method: 'POST', token});
      setBanner('Delivery marked complete. Impact metrics updated.');
      await loadTasks();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark delivery complete.');
    }
  }

  const openPickups = tasks.filter((t) => t.status === 'approved');
  const myActive = tasks.filter(
    (t) => ['assigned', 'picked_up'].includes(t.status) && (!t.volunteer_id || t.volunteer_id === user.id),
  );
  const completed = tasks.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">
          Volunteer Rescue Dispatch — {user.name}
        </h2>
        <p className="text-sm text-[#4B6358] mt-1">
          Claim approved pickups, verify handoffs via QR code, and complete community deliveries.
        </p>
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

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Open Pickup Tasks</p>
          <p className="font-display text-3xl font-bold text-[#B45309] tabular-nums mt-1.5">{openPickups.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Active Runs</p>
          <p className="font-display text-3xl font-bold text-[#15803D] tabular-nums mt-1.5">{myActive.length}</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Completed Deliveries</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">{completed.length}</p>
        </div>
      </div>

      {/* Active Assignments */}
      <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6EDE8]">
          <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
            My Active Delivery Assignments ({myActive.length})
          </h3>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-[#526B5F]">Loading assignments...</div>
        ) : myActive.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526B5F]">
            No active deliveries right now. Claim an available task below to get started.
          </div>
        ) : (
          <div className="divide-y divide-[#E6EDE8]">
            {myActive.map((task) => (
              <div key={task.id} className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#526B5F]">
                    <StatusLabel status={task.status} />
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {task.requested_quantity} {task.unit}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>~{task.estimated_meals} meals</span>
                  </div>
                  <h4 className="font-display text-lg font-semibold text-[#0A2E1F]">{task.food_name}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#415C50] pt-1">
                    <div>
                      <p className="font-semibold text-[#0A2E1F]">Pickup From: {task.donor_organization}</p>
                      <p className="flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>{task.pickup_location}</span>
                      </p>
                      {task.donor_phone && (
                        <p className="flex items-center gap-1 mt-0.5">
                          <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                          <span>{task.donor_phone}</span>
                        </p>
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-[#0A2E1F]">
                        Deliver To: {task.requester_organization || task.requester_name}
                      </p>
                      <p className="flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>{task.requester_address || task.city}</span>
                      </p>
                      <p className="flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>{task.pickup_window}</span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {task.status === 'assigned' && (
                    <button
                      type="button"
                      onClick={() =>
                        setVerifyModal({
                          donationId: task.donation_id,
                          requestId: task.id,
                          foodName: task.food_name,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0A2E1F] hover:bg-[#144732] rounded-lg transition-colors"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Verify Pickup QR</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => markDelivered(task.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Delivered</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Available Pickup Tasks */}
      <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6EDE8]">
          <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
            Available Pickup Tasks ({openPickups.length})
          </h3>
        </div>
        {openPickups.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526B5F]">
            All approved surplus donations are currently assigned.
          </div>
        ) : (
          <div className="divide-y divide-[#E6EDE8]">
            {openPickups.map((task) => (
              <div key={task.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#526B5F]">
                    <span>{task.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {task.requested_quantity} {task.unit}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{task.pickup_window}</span>
                  </div>
                  <h4 className="text-base font-semibold text-[#0A2E1F] mt-1">{task.food_name}</h4>
                  <p className="text-xs text-[#415C50] mt-1">
                    {task.donor_organization} ({task.pickup_location}) → {task.requester_organization || task.requester_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => acceptAssignment(task.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  <Truck className="w-4 h-4" />
                  <span>Accept Delivery</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed Deliveries History */}
      <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6EDE8]">
          <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
            Completed Deliveries ({completed.length})
          </h3>
        </div>
        {completed.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#526B5F]">No completed deliveries logged yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6EDE8] bg-[#F8FAF9] text-xs font-semibold text-[#526B5F]">
                  <th className="py-3 px-5">Food Lot</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4 text-right">Meals</th>
                  <th className="py-3 px-5 text-right">Delivered At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDE8] text-sm">
                {completed.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 px-5 font-semibold text-[#0A2E1F]">{c.food_name}</td>
                    <td className="py-3 px-4 text-xs text-[#4B6358]">
                      {c.donor_organization} → {c.requester_organization || c.requester_name}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#15803D] font-semibold">
                      {c.estimated_meals}
                    </td>
                    <td className="py-3 px-5 text-right text-xs font-mono tabular-nums text-[#526B5F]">
                      {c.delivered_at ? new Date(c.delivered_at).toLocaleDateString() : 'Verified'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {verifyModal && (
        <QrModal
          donationId={verifyModal.donationId}
          requestId={verifyModal.requestId}
          foodName={verifyModal.foodName}
          mode="verify"
          token={token}
          onClose={() => setVerifyModal(null)}
          onVerified={() => {
            setBanner('Pickup QR verified. Item is now in transit.');
            loadTasks();
            onNotificationsChanged();
          }}
        />
      )}
    </div>
  );
}
