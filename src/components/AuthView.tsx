import {useState} from 'react';
import {ArrowLeft, CheckCircle2, Lock, Mail, User, Building2, MapPin, Phone} from 'lucide-react';
import {apiRequest} from '../api';
import type {UserProfile, UserRole} from '../types';

interface AuthViewProps {
  initialMode: 'login' | 'register' | 'forgot';
  initialRole?: UserRole;
  onBack: () => void;
  onAuthenticated: (token: string, user: UserProfile) => void;
}

const DEMO_ACCOUNTS: Array<{role: UserRole; label: string; email: string; org: string}> = [
  {role: 'donor', label: 'Food Donor', email: 'bakery@greenleaf.org', org: 'Greenleaf Artisan Bakery'},
  {role: 'ngo', label: 'NGO / Charity', email: 'intake@cityharvestngo.org', org: 'City Harvest Relief NGO'},
  {role: 'volunteer', label: 'Volunteer', email: 'dispatch@metrovolunteers.org', org: 'Metro Rapid Rescue'},
  {role: 'recipient', label: 'Recipient', email: 'maya.lin@community.org', org: 'Mission Pantry'},
  {role: 'admin', label: 'Administrator', email: 'admin@surplusmgo.org', org: 'SurplusM Operations'},
];

export function AuthView({initialMode, initialRole = 'donor', onBack, onAuthenticated}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>(initialRole === 'admin' ? 'donor' : initialRole);
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('San Francisco');

  // Forgot password state
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [codePreview, setCodePreview] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{token: string; user: UserProfile}>('/api/auth/login', {
        method: 'POST',
        body: {email, password},
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSignIn(demoEmail: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{token: string; user: UserProfile}>('/api/auth/login', {
        method: 'POST',
        body: {email: demoEmail, password: 'SurplusM2026!'},
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{token: string; user: UserProfile}>('/api/auth/register', {
        method: 'POST',
        body: {name, email, password, role, organization, phone, address, city},
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{message: string; verificationCodePreview?: string}>(
        '/api/auth/forgot-password',
        {method: 'POST', body: {email}},
      );
      setSuccessMsg(res.message);
      if (res.verificationCodePreview) {
        setCodePreview(res.verificationCodePreview);
      }
      setResetStep('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to issue reset code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{message: string}>('/api/auth/reset-password', {
        method: 'POST',
        body: {email, code: resetCode, newPassword},
      });
      setSuccessMsg(res.message);
      setCodePreview(null);
      setMode('login');
      setResetStep('request');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAF9]">
      {/* Left Brand Panel */}
      <aside className="lg:col-span-5 bg-[#0A2E1F] text-white p-8 lg:p-12 flex flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#B7D7C5] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="mt-10">
            <h1 className="font-display text-3xl font-bold tracking-tight">SurplusM Go</h1>
            <p className="text-sm text-[#86EFAC] mt-2">Turning Food Surplus into Community Support.</p>
          </div>

          <p className="text-sm text-[#D1E3D8] leading-relaxed mt-8 max-w-md">
            Sign in to publish food donations, coordinate NGO intake, accept volunteer delivery runs, or monitor city-wide food waste reduction metrics.
          </p>
        </div>

        <div className="mt-10 pt-6 border-t border-white/15 space-y-2 text-xs text-[#B7D7C5]">
          <p className="font-semibold text-white">Verified Access Controls</p>
          <p>JWT-authenticated sessions · Scrypt password security · Role-scoped dashboards</p>
        </div>
      </aside>

      {/* Right Form Container */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F6F3] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'forgot' ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
              }`}
            >
              Reset Password
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]" role="alert">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <div className="space-y-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@organization.org"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="login-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="font-medium text-[#15803D] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {loading ? 'Signing In...' : 'Sign In to Workspace'}
                </button>
              </form>

              <div className="pt-5 border-t border-[#E6EDE8]">
                <p className="text-xs font-semibold text-[#344E41] mb-2.5">
                  Instant Demo Role Sign-In
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.role}
                      type="button"
                      disabled={loading}
                      onClick={() => handleDemoSignIn(acc.email)}
                      className="text-left p-2.5 rounded-lg border border-[#DCE5DF] hover:border-[#15803D] hover:bg-[#F4FAF6] transition-colors"
                    >
                      <span className="block text-xs font-semibold text-[#0A2E1F]">{acc.label}</span>
                      <span className="block text-[11px] text-[#526B5F] truncate">{acc.org}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1.5">
                  Account Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    {id: 'donor' as UserRole, label: 'Food Donor'},
                    {id: 'ngo' as UserRole, label: 'NGO / Charity'},
                    {id: 'volunteer' as UserRole, label: 'Volunteer'},
                    {id: 'recipient' as UserRole, label: 'Food Recipient'},
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRole(item.id)}
                      className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        role === item.id
                          ? 'bg-[#0A2E1F] text-white border-[#0A2E1F]'
                          : 'bg-white text-[#344E41] border-[#CBD8D0] hover:border-[#15803D]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Jordan Patel"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-org" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Organization / Kitchen
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="reg-org"
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Oak Street Kitchen"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="jordan@example.org"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="reg-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (415) 555-0199"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-address" className="block text-xs font-semibold text-[#344E41] mb-1">
                    Street Address
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                    <input
                      id="reg-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="320 Valencia St"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-city" className="block text-xs font-semibold text-[#344E41] mb-1">
                    City
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-[#344E41] mb-1">
                  Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#647D70] absolute left-3 top-2.5" aria-hidden="true" />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a secure password"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 rounded-lg transition-colors"
              >
                {loading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <p className="text-xs text-[#415C50]">
                    Enter your registered email address to generate a 6-digit verification code.
                  </p>
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#344E41] mb-1">
                      Account Email
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@organization.org"
                      className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                  >
                    {loading ? 'Generating Code...' : 'Send Verification Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  {codePreview && (
                    <div className="p-3 rounded-lg bg-[#F1F6F3] border border-[#DCE5DF] text-xs text-[#0A2E1F]">
                      Verification code issued for demonstration:{' '}
                      <span className="font-mono font-bold tabular-nums">{codePreview}</span>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-[#344E41] mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-[#344E41] mb-1">
                      New Password (minimum 8 characters)
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD8D0] rounded-lg focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors"
                  >
                    {loading ? 'Updating Password...' : 'Confirm Password Reset'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
