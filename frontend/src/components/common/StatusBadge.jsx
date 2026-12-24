import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, Crown, User, Users, ShieldCheck } from 'lucide-react';

const STATUS_MAP = {
  ACKNOWLEDGED: {
    label: 'Acknowledged',
    classes: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    Icon: ShieldCheck,
  },
  SUBMITTED: {
    label: 'Submitted',
    classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Icon: CheckCircle2,
  },
  PENDING: {
    label: 'Pending',
    classes: 'bg-brand-50 text-brand-700 ring-brand-600/20',
    Icon: Clock,
  },
  OVERDUE: {
    label: 'Overdue',
    classes: 'bg-red-50 text-red-700 ring-red-600/20',
    Icon: AlertTriangle,
  },
  GROUP: {
    label: 'Group',
    classes: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    Icon: Users,
  },
  INDIVIDUAL: {
    label: 'Individual',
    classes: 'bg-purple-50 text-purple-700 ring-purple-600/20',
    Icon: User,
  },
  LEADER: {
    label: 'Leader',
    classes: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    Icon: Crown,
  },
  MEMBER: {
    label: 'Member',
    classes: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    Icon: User,
  },
  ADMIN: {
    label: 'Professor / Admin',
    classes: 'bg-navy-50 text-navy-800 ring-navy-700/20',
    Icon: Crown,
  },
  STUDENT: {
    label: 'Student',
    classes: 'bg-brand-50 text-brand-700 ring-brand-600/20',
    Icon: User,
  },
};

export default function StatusBadge({ status, label, showIcon = true, size = 'sm' }) {
  const key = (status || '').toUpperCase();
  const config = STATUS_MAP[key] || {
    label: label || status || 'Unknown',
    classes: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    Icon: Clock,
  };

  const Icon = config.Icon;
  const sizeClass = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${sizeClass} ${config.classes}`}
    >
      {showIcon && <Icon className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />}
      {label || config.label}
    </span>
  );
}
