import React, { useCallback, useEffect, useState } from 'react';
import { Search, GraduationCap } from 'lucide-react';
import { adminAPI } from '../../services/api';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, getErrorMessage, getInitials } from '../../utils/formatters';

export default function ManageStudents() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminAPI.getStudentsOverview({ search: search.trim() || undefined });
      setStudents(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load students.'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadStudents, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadStudents, search]);

  const columns = [
    {
      key: 'student',
      header: 'Student',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">
            {getInitials(row.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900">{row.name}</p>
            <p className="truncate text-xs text-slate-500">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'studentId',
      header: 'Student ID',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-slate-700">{row.studentId}</span>
      ),
    },
    {
      key: 'group',
      header: 'Group Membership',
      render: (row) =>
        row.group ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-800">{row.group.name}</span>
            <StatusBadge status={row.group.role} size="xs" />
          </div>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
            Not in a group
          </span>
        ),
    },
    {
      key: 'progress',
      header: 'Assignments Status',
      render: (row) => (
        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-emerald-700">{row.stats.completed} done</span>
          <span className="text-slate-300">·</span>
          <span className="text-brand-700">{row.stats.pending} pending</span>
          {row.stats.overdue > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-red-600">{row.stats.overdue} overdue</span>
            </>
          )}
        </div>
      ),
    },
    {
      key: 'joined',
      header: 'Registered',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Manage Students</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search registered students by name, email, or ID and inspect their group status.
          </p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or student ID..."
            className="input-field py-2 pl-9"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadStudents} />
      ) : (
        <DataTable
          columns={columns}
          rows={students}
          emptyState={
            <EmptyState
              icon={GraduationCap}
              title="No students found"
              description="Try searching with a different name, email address, or student ID."
            />
          }
        />
      )}
    </div>
  );
}
