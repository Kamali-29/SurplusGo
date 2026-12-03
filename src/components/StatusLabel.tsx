import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Truck,
  PackageCheck,
  XCircle,
  CircleDashed,
} from 'lucide-react';

interface StatusLabelProps {
  status: string;
}

const STATUS_MAP: Record<
  string,
  {label: string; colorClass: string; Icon: typeof CheckCircle2}
> = {
  available: {
    label: 'Available',
    colorClass: 'text-[#15803D]',
    Icon: CheckCircle2,
  },
  requested: {
    label: 'Requested',
    colorClass: 'text-[#B45309]',
    Icon: Clock,
  },
  pending: {
    label: 'Pending Approval',
    colorClass: 'text-[#B45309]',
    Icon: Clock,
  },
  approved: {
    label: 'Approved',
    colorClass: 'text-[#0F5132]',
    Icon: PackageCheck,
  },
  assigned: {
    label: 'Courier Assigned',
    colorClass: 'text-[#0F5132]',
    Icon: Truck,
  },
  picked_up: {
    label: 'In Transit',
    colorClass: 'text-[#15803D]',
    Icon: Truck,
  },
  delivered: {
    label: 'Delivered',
    colorClass: 'text-[#14532D]',
    Icon: CheckCircle2,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-[#14532D]',
    Icon: CheckCircle2,
  },
  rejected: {
    label: 'Declined',
    colorClass: 'text-[#B91C1C]',
    Icon: XCircle,
  },
  expired: {
    label: 'Expired',
    colorClass: 'text-[#B91C1C]',
    Icon: AlertTriangle,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-[#64748B]',
    Icon: CircleDashed,
  },
};

export function StatusLabel({status}: StatusLabelProps) {
  const cfg = STATUS_MAP[status] || {
    label: status.replace(/_/g, ' '),
    colorClass: 'text-[#475569]',
    Icon: CircleDashed,
  };
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cfg.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function formatExpiryCountdown(expiresAt: string): {text: string; urgent: boolean; expired: boolean} {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) {
    return {text: 'Expired', urgent: false, expired: true};
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return {text: `${days}d ${hours % 24}h left`, urgent: false, expired: false};
  }
  if (hours > 0) {
    return {text: `${hours}h ${mins}m left`, urgent: hours < 4, expired: false};
  }
  return {text: `${mins}m left`, urgent: true, expired: false};
}
