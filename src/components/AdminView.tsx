import {useCallback, useEffect, useState} from 'react';
import {Trash2, ShieldCheck, ShieldOff} from 'lucide-react';
import {apiRequest} from '../api';
import {StatusLabel} from './StatusLabel';
import type {AdminOverview, Donation, UserProfile, UserRole} from '../types';

interface AdminViewProps {
  token: string;
  currentUser: UserProfile;
}

export function AdminView({token, currentUser}: AdminViewProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [tab, setTab] = useState<'users' | 'donations'>('users');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, us, don] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview', {token}),
        apiRequest<{users: UserProfile[]}>('/api/admin/users', {token}),
        apiRequest<{donations: Donation[]}>('/api/donations', {token}),
      ]);
      setOverview(ov);
      setUsers(us.users);
      setDonations(don.donations);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function toggleUserStatus(user: UserProfile) {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        token,
        body: {status: nextStatus},
      });
      setBanner(`${user.name} is now ${nextStatus}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  }

  async function updateUserRole(userId: string, role: UserRole) {
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        token,
        body: {role},
      });
      setBanner('User role updated.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    }
  }

  async function removeDonation(id: string) {
    try {
      await apiRequest(`/api/donations/${id}`, {method: 'DELETE', token});
      setBanner('Donation listing deleted by administrator.');
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete donation.');
    }
  }

  const filteredUsers = roleFilter === 'all' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">
          Platform Administration & Governance
        </h2>
        <p className="text-sm text-[#4B6358] mt-1">
          Monitor network users, verify active food donations, and track food waste reduction totals.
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

      {/* Comprehensive Admin KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Registered Users</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {overview?.users.total_users ?? 0}
          </p>
          <p className="text-xs text-[#526B5F] mt-1 tabular-nums">
            {overview?.users.donors ?? 0} donors · {overview?.users.ngos ?? 0} NGOs
          </p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Total Food Donations</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {overview?.donations.total_donations ?? 0}
          </p>
          <p className="text-xs text-[#15803D] mt-1 tabular-nums">
            {overview?.donations.available ?? 0} available now
          </p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Pending / Completed</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {overview?.requests.pending_requests ?? 0} / {overview?.donations.completed ?? 0}
          </p>
          <p className="text-xs text-[#526B5F] mt-1">Requests pending vs completed</p>
        </div>
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Waste Diverted</p>
          <p className="font-display text-3xl font-bold text-[#15803D] tabular-nums mt-1.5">
            {overview?.donations.co2_saved_kg ?? 0} kg
          </p>
          <p className="text-xs text-[#526B5F] mt-1 tabular-nums">
            {overview?.donations.meals_rescued ?? 0} meals rescued
          </p>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-1 p-1 bg-[#EDF3EF] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            tab === 'users' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
          }`}
        >
          User Management ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('donations')}
          className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
            tab === 'donations' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
          }`}
        >
          Donation Monitoring ({donations.length})
        </button>
      </div>

      {loading ? (
        <div className="p-8 bg-white border border-[#DCE5DF] rounded-xl text-center text-sm text-[#526B5F]">
          Loading administration records...
        </div>
      ) : tab === 'users' ? (
        <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EDE8] flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">Platform Accounts</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'donor', 'ngo', 'volunteer', 'recipient', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize ${
                    roleFilter === r ? 'bg-[#0A2E1F] text-white' : 'bg-[#F1F6F3] text-[#4B6358]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6EDE8] bg-[#F8FAF9] text-xs font-semibold text-[#526B5F]">
                  <th className="py-3 px-5">User & Organization</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDE8] text-sm">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 px-5">
                      <p className="font-semibold text-[#0A2E1F]">{u.name}</p>
                      <p className="text-xs text-[#526B5F]">{u.organization}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#4B6358]">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                        className="px-2 py-1 text-xs font-semibold border border-[#CBD8D0] rounded bg-white capitalize disabled:opacity-60"
                      >
                        <option value="donor">donor</option>
                        <option value="ngo">ngo</option>
                        <option value="volunteer">volunteer</option>
                        <option value="recipient">recipient</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4B6358]">{u.city}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold capitalize ${
                          u.status === 'active' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                            u.status === 'active'
                              ? 'text-[#991B1B] bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                              : 'text-[#15803D] bg-[#ECFDF5] hover:bg-[#D1FAE5]'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EDE8]">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              All Platform Donations
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6EDE8] bg-[#F8FAF9] text-xs font-semibold text-[#526B5F]">
                  <th className="py-3 px-5">Food Lot</th>
                  <th className="py-3 px-4">Donor</th>
                  <th className="py-3 px-4 text-right">Quantity</th>
                  <th className="py-3 px-4 text-right">Meals / CO₂</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDE8] text-sm">
                {donations.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 px-5">
                      <p className="font-semibold text-[#0A2E1F]">{d.food_name}</p>
                      <p className="text-xs text-[#526B5F]">
                        {d.category} · {d.pickup_location}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#4B6358]">{d.donor_organization || d.donor_name}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {d.quantity} {d.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {d.estimated_meals} / {d.co2_saved_kg} kg
                    </td>
                    <td className="py-3 px-4">
                      <StatusLabel status={d.status} />
                    </td>
                    <td className="py-3 px-5 text-right">
                      {!['picked_up', 'delivered'].includes(d.status) && (
                        <button
                          type="button"
                          onClick={() => removeDonation(d.id)}
                          className="p-2 text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                          aria-label={`Delete ${d.food_name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
