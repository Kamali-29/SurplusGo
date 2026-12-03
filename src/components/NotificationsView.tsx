import {useState} from 'react';
import {Bell, CheckCheck, AlertTriangle, Package, Truck, Info} from 'lucide-react';
import {apiRequest} from '../api';
import type {AppNotification} from '../types';

interface NotificationsViewProps {
  token: string;
  notifications: AppNotification[];
  onRefresh: () => void;
}

export function NotificationsView({token, notifications, onRefresh}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread' | 'expiry_alert' | 'request' | 'delivery'>('all');
  const [busy, setBusy] = useState(false);

  const filtered = notifications.filter((n) => {
    if (filter === 'unread') return n.is_read === 0;
    if (filter !== 'all') return n.type === filter;
    return true;
  });

  async function markOneRead(id: string) {
    await apiRequest(`/api/notifications/${id}/read`, {method: 'PATCH', token});
    onRefresh();
  }

  async function markAllRead() {
    setBusy(true);
    try {
      await apiRequest('/api/notifications/read-all', {method: 'POST', token});
      onRefresh();
    } finally {
      setBusy(false);
    }
  }

  function renderIcon(type: AppNotification['type']) {
    if (type === 'expiry_alert') return <AlertTriangle className="w-4 h-4 text-[#B45309]" />;
    if (type === 'request') return <Package className="w-4 h-4 text-[#15803D]" />;
    if (type === 'delivery') return <Truck className="w-4 h-4 text-[#0A2E1F]" />;
    return <Info className="w-4 h-4 text-[#4B6358]" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">Notifications & Alerts</h2>
          <p className="text-sm text-[#4B6358] mt-1">
            Automated expiry warnings, request approvals, and delivery updates.
          </p>
        </div>
        <button
          type="button"
          disabled={busy || notifications.every((n) => n.is_read === 1)}
          onClick={markAllRead}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0A2E1F] bg-white border border-[#DCE5DF] hover:bg-[#F1F6F3] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <CheckCheck className="w-4 h-4 text-[#15803D]" />
          <span>Mark All as Read</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDF3EF] rounded-lg w-fit">
        {[
          {id: 'all', label: 'All Alerts'},
          {id: 'unread', label: 'Unread'},
          {id: 'expiry_alert', label: 'Expiry Alerts'},
          {id: 'request', label: 'Requests'},
          {id: 'delivery', label: 'Deliveries'},
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              filter === tab.id ? 'bg-white text-[#0A2E1F] shadow-xs' : 'text-[#4B6358] hover:text-[#0A2E1F]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-10 text-center">
          <Bell className="w-8 h-8 text-[#94A89D] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#0A2E1F]">No notifications match this filter</p>
          <p className="text-xs text-[#526B5F] mt-1">
            New expiry warnings and request updates appear here automatically.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#E6EDE8]">
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`p-5 flex items-start justify-between gap-4 ${
                item.is_read === 0 ? 'bg-[#F5FAF7]' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 p-2 rounded-lg bg-white border border-[#E2EAE4] shrink-0">
                  {renderIcon(item.type)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#0A2E1F]">{item.title}</h3>
                    {item.is_read === 0 && (
                      <span className="text-[11px] font-semibold text-[#15803D]">Unread</span>
                    )}
                  </div>
                  <p className="text-sm text-[#415C50] mt-1">{item.message}</p>
                  <p className="text-xs text-[#647D70] mt-1.5 font-mono tabular-nums">
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              {item.is_read === 0 && (
                <button
                  type="button"
                  onClick={() => markOneRead(item.id)}
                  className="text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
