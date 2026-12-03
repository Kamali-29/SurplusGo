import {useState} from 'react';
import {CheckCircle2, Save} from 'lucide-react';
import {apiRequest} from '../api';
import type {UserProfile} from '../types';

interface ProfileViewProps {
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

export function ProfileView({token, user, onUserUpdated}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [organization, setOrganization] = useState(user.organization);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [city, setCity] = useState(user.city);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const res = await apiRequest<{user: UserProfile}>('/api/auth/profile', {
        method: 'PATCH',
        token,
        body: {name, organization, phone, address, city},
      });
      onUserUpdated(res.user);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">Account Profile & Location</h2>
        <p className="text-sm text-[#4B6358] mt-1">
          Keep your organization details and pickup address up to date for accurate distance matching.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#E6EDE8] text-xs">
          <div>
            <span className="text-[#526B5F]">Account Email</span>
            <p className="font-mono font-medium text-[#0A2E1F] mt-0.5">{user.email}</p>
          </div>
          <div>
            <span className="text-[#526B5F]">Assigned Role</span>
            <p className="font-semibold text-[#15803D] capitalize mt-0.5">{user.role}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-[#344E41] mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prof-org" className="block text-xs font-semibold text-[#344E41] mb-1">
              Organization / Kitchen Name
            </label>
            <input
              id="prof-org"
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-semibold text-[#344E41] mb-1">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="prof-city" className="block text-xs font-semibold text-[#344E41] mb-1">
              City
            </label>
            <input
              id="prof-city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-addr" className="block text-xs font-semibold text-[#344E41] mb-1">
            Default Address / Loading Bay
          </label>
          <input
            id="prof-addr"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-[#991B1B]" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Profile details saved.</span>
          </p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
