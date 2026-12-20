import React from 'react';
import { Mail, Hash, Calendar, Users, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';
import { formatDate, getInitials } from '../utils/formatters';

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card p-6 sm:p-8">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-xl font-semibold text-white shadow-sm">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-semibold text-slate-900">{user?.name}</h2>
              <StatusBadge status={user?.role} />
            </div>
            <p className="mt-1 text-sm text-slate-500">{user?.email}</p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Mail className="h-3.5 w-3.5" />
              Email address
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{user?.email}</p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Hash className="h-3.5 w-3.5" />
              Student ID
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-900">
              {user?.studentId || 'Not applicable (Admin)'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Member since
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{formatDate(user?.createdAt)}</p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5" />
              Account role
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-900">{user?.role}</p>
          </div>
        </div>
      </div>

      {user?.role === 'STUDENT' && (
        <div className="card p-6">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-semibold text-slate-900">Current Group Membership</h3>
          </div>
          {user?.groupMembership ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{user.groupMembership.group?.name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Joined on {formatDate(user.groupMembership.joinedAt)}
                </p>
              </div>
              <StatusBadge status={user.groupMembership.role} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              You are not currently assigned to an academic group. Visit <strong>My Group</strong> to create a group or ask a group leader to add you.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
