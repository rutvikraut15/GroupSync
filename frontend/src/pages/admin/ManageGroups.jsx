import React, { useCallback, useEffect, useState } from 'react';
import { Users, Crown, CheckCircle2, Search } from 'lucide-react';
import { adminAPI } from '../../services/api';
import ProgressBar from '../../components/common/ProgressBar';
import StatusBadge from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { formatDateTime, getErrorMessage } from '../../utils/formatters';

export default function ManageGroups() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminAPI.getGroupsOverview();
      setGroups(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load groups.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const filteredGroups = groups.filter((group) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      group.name.toLowerCase().includes(q) ||
      (group.leader?.name || '').toLowerCase().includes(q) ||
      group.members.some((m) => m.user.name.toLowerCase().includes(q))
    );
  });

  if (loading) return <TableSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadGroups} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Manage Groups</h2>
          <p className="mt-1 text-sm text-slate-500">
            View all academic groups, team leaders, members, and confirmed assignment submissions.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search groups or members..."
            className="input-field py-2 pl-9"
          />
        </div>
      </div>

      {filteredGroups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No groups found"
          description="No academic groups match your current search filter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredGroups.map((group) => (
            <div key={group.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{group.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {group.memberCount} member{group.memberCount === 1 ? '' : 's'} · Leader:{' '}
                    <span className="font-medium text-slate-700">{group.leader?.name || 'N/A'}</span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                  <Crown className="h-3 w-3" />
                  {group.leader?.studentId || 'Leader'}
                </span>
              </div>

              {group.description && (
                <p className="mt-2 line-clamp-2 text-xs text-slate-600">{group.description}</p>
              )}

              <div className="mt-4">
                <ProgressBar
                  value={group.completionRate}
                  label={`${group.completedCount}/${group.assignedCount} assigned completed`}
                  size="sm"
                  color={group.completionRate === 100 ? 'emerald' : 'brand'}
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {group.members.map((m) => (
                  <span
                    key={m.id}
                    className={`rounded-md px-2 py-1 text-xs ${
                      m.role === 'LEADER'
                        ? 'bg-navy-50 font-medium text-navy-900'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {m.user.name}
                    {m.role === 'LEADER' ? ' (Leader)' : ''}
                  </span>
                ))}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recent Submissions ({group.submissions.length})
                </p>
                {group.submissions.length === 0 ? (
                  <p className="text-xs text-slate-400">No submissions confirmed yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {group.submissions.slice(0, 3).map((sub) => (
                      <li key={sub.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-slate-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span className="truncate">{sub.assignment.title}</span>
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatDateTime(sub.confirmedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 pt-1 text-xs">
                <StatusBadge status="SUBMITTED" label={`${group.completedCount} done`} size="xs" />
                <StatusBadge status="PENDING" label={`${group.pendingCount} pending`} size="xs" />
                {group.overdueCount > 0 && (
                  <StatusBadge status="OVERDUE" label={`${group.overdueCount} overdue`} size="xs" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
