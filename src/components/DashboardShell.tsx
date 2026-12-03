import {useCallback, useEffect, useState} from 'react';
import {
  LayoutDashboard,
  BarChart3,
  Bell,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import {apiRequest} from '../api';
import {DonorView} from './DonorView';
import {BrowseDonationsView} from './BrowseDonationsView';
import {VolunteerView} from './VolunteerView';
import {AdminView} from './AdminView';
import {AnalyticsView} from './AnalyticsView';
import {NotificationsView} from './NotificationsView';
import {ProfileView} from './ProfileView';
import type {AppNotification, UserProfile, UserRole} from '../types';

interface DashboardShellProps {
  token: string;
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

type NavTab = 'workspace' | 'analytics' | 'notifications' | 'profile';

const ROLE_WORKSPACE_TITLE: Record<UserRole, string> = {
  admin: 'Admin Console',
  donor: 'Donor Studio',
  ngo: 'NGO Relief Hub',
  volunteer: 'Courier Dispatch',
  recipient: 'Community Food Access',
};

export function DashboardShell({token, user, onUserUpdated, onLogout}: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState<NavTab>('workspace');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(() => {
    apiRequest<{notifications: AppNotification[]; unreadCount: number}>('/api/notifications', {token})
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const navItems: Array<{id: NavTab; label: string; Icon: typeof LayoutDashboard; badge?: number}> = [
    {id: 'workspace', label: ROLE_WORKSPACE_TITLE[user.role], Icon: LayoutDashboard},
    {id: 'analytics', label: 'Impact Analytics', Icon: BarChart3},
    {id: 'notifications', label: 'Notifications', Icon: Bell, badge: unreadCount},
    {id: 'profile', label: 'Profile & Location', Icon: UserCircle},
  ];

  const activeLabel = navItems.find((n) => n.id === activeTab)?.label || 'Workspace';

  function renderSidebarContent() {
    return (
      <div className="flex flex-col h-full justify-between p-5 bg-[#0A2E1F] text-white">
        <div>
          <div className="px-2 pb-6 border-b border-white/15">
            <p className="font-display text-xl font-bold tracking-tight">SurplusM Go</p>
            <p className="text-xs text-[#86EFAC] mt-1 capitalize">{user.role} Workspace</p>
          </div>

          <nav className="mt-6 space-y-1.5" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.Icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#15803D] text-white'
                      : 'text-[#D1E3D8] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded bg-white/15 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-5 border-t border-white/15 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-white truncate">{user.name}</p>
            <p className="text-xs text-[#B7D7C5] truncate">{user.organization || user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#D1E3D8] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full relative z-10">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-black/40"
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-[#DCE5DF] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-[#0A2E1F] hover:bg-[#F1F6F3]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#526B5F] truncate">
              <span className="font-semibold text-[#0A2E1F]">SurplusM Go</span>
              <span aria-hidden="true">/</span>
              <span className="capitalize">{user.role}</span>
              <span aria-hidden="true">/</span>
              <span className="text-[#0A2E1F] font-medium truncate">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#0A2E1F] bg-[#F1F6F3] hover:bg-[#E2EAE4] rounded-lg transition-colors whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 text-[#15803D]" />
              <span>Alerts</span>
              {unreadCount > 0 && (
                <span className="font-mono tabular-nums text-[#15803D]">({unreadCount})</span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'workspace' && (
            <>
              {user.role === 'donor' && (
                <DonorView token={token} user={user} onNotificationsChanged={loadNotifications} />
              )}
              {(user.role === 'ngo' || user.role === 'recipient') && (
                <BrowseDonationsView
                  token={token}
                  user={user}
                  onNotificationsChanged={loadNotifications}
                />
              )}
              {user.role === 'volunteer' && (
                <VolunteerView token={token} user={user} onNotificationsChanged={loadNotifications} />
              )}
              {user.role === 'admin' && <AdminView token={token} currentUser={user} />}
            </>
          )}

          {activeTab === 'analytics' && <AnalyticsView token={token} />}

          {activeTab === 'notifications' && (
            <NotificationsView
              token={token}
              notifications={notifications}
              onRefresh={loadNotifications}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView token={token} user={user} onUserUpdated={onUserUpdated} />
          )}
        </main>
      </div>
    </div>
  );
}
