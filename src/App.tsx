import {useState} from 'react';
import {LandingPage} from './components/LandingPage';
import {AuthView} from './components/AuthView';
import {DashboardShell} from './components/DashboardShell';
import type {UserProfile, UserRole} from './types';

export default function App() {
  const [view, setView] = useState<'landing' | 'auth' | 'dashboard'>('landing');
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [preselectRole, setPreselectRole] = useState<UserRole>('donor');

  // JWT token held exclusively in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  function handleNavigateAuth(mode: 'login' | 'register', role?: UserRole) {
    setAuthMode(mode);
    if (role) setPreselectRole(role);
    setView('auth');
  }

  function handleAuthenticated(nextToken: string, nextUser: UserProfile) {
    setToken(nextToken);
    setUser(nextUser);
    setView('dashboard');
  }

  function handleLogout() {
    setToken(null);
    setUser(null);
    setView('landing');
  }

  if (view === 'dashboard' && token && user) {
    return (
      <DashboardShell
        token={token}
        user={user}
        onUserUpdated={setUser}
        onLogout={handleLogout}
      />
    );
  }

  if (view === 'auth') {
    return (
      <AuthView
        initialMode={authMode}
        initialRole={preselectRole}
        onBack={() => setView('landing')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return <LandingPage onNavigateAuth={handleNavigateAuth} />;
}
