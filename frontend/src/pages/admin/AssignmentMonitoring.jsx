import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  ExternalLink,
  Users,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { adminAPI, assignmentAPI } from '../../services/api';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import ProgressBar from '../../components/common/ProgressBar';
import DataTable from '../../components/common/DataTable';
import { DashboardSkeleton, TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { formatDateTime, getErrorMessage } from '../../utils/formatters';

export default function AssignmentMonitoring() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [assignments, setAssignments] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('assignmentId') || '');
  const [progress, setProgress] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    const loadList = async () => {
      setLoadingList(true);
      try {
        const res = await assignmentAPI.list({ limit: 100 });
        const list = res.data.data || [];
        setAssignments(list);
        if (!selectedId && list.length > 0) {
          setSelectedId(list[0].id);
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load assignments.'));
      } finally {
        setLoadingList(false);
      }
    };
    loadList();
  }, [selectedId]);

  const loadProgress = useCallback(async (assignmentId) => {
    if (!assignmentId) return;
    setLoadingProgress(true);
    setError(null);
    try {
      const res = await adminAPI.getAssignmentProgress(assignmentId);
      setProgress(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load assignment progress.'));
    } finally {
      setLoadingProgress(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      setSearchParams({ assignmentId: selectedId }, { replace: true });
      loadProgress(selectedId);
    }
  }, [selectedId, loadProgress, setSearchParams]);

  const isIndividual = progress?.assignment?.submissionType === 'INDIVIDUAL';

  const filteredRows = useMemo(() => {
    const raw = isIndividual ? progress?.studentStatuses || [] : progress?.groupStatuses || [];
    const q = searchQuery.trim().toLowerCase();
    return raw.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      if (isIndividual) {
        return (
          (row.studentName || '').toLowerCase().includes(q) ||
          (row.studentEmail || '').toLowerCase().includes(q) ||
          (row.studentCode || '').toLowerCase().includes(q)
        );
      }
      return (
        (row.groupName || '').toLowerCase().includes(q) ||
        (row.leader?.name || '').toLowerCase().includes(q) ||
        (row.leader?.email || '').toLowerCase().includes(q)
      );
    });
  }, [progress, isIndividual, searchQuery, statusFilter]);

  if (loadingList) return <DashboardSkeleton />;
  if (assignments.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No assignments to monitor"
        description="Publish an assignment first to track submission and acknowledgment status."
      />
    );
  }

  const groupColumns = [
    {
      key: 'groupName',
      header: 'Group',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.groupName}</p>
          <p className="text-xs text-slate-500">
            {row.memberCount} member{row.memberCount === 1 ? '' : 's'}
          </p>
        </div>
      ),
    },
    {
      key: 'leader',
      header: 'Group Leader',
      render: (row) =>
        row.leader ? (
          <div>
            <p className="text-sm font-medium text-slate-800">{row.leader.name}</p>
            <p className="text-xs text-slate-500">{row.leader.email}</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">No leader</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'confirmedBy',
      header: 'Submitted By',
      render: (row) =>
        row.submission ? (
          <div>
            <p className="text-sm text-slate-800">{row.submission.confirmedBy?.name}</p>
            <p className="text-xs text-slate-500">{formatDateTime(row.submission.confirmedAt)}</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not submitted</span>
        ),
    },
    {
      key: 'acknowledged',
      header: 'Acknowledgment',
      render: (row) =>
        row.submission?.acknowledgedAt ? (
          <div>
            <p className="text-sm font-medium text-indigo-700">
              {row.submission.acknowledgedBy?.name || row.submission.confirmedBy?.name}
            </p>
            <p className="text-xs text-slate-500">{formatDateTime(row.submission.acknowledgedAt)}</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not acknowledged</span>
        ),
    },
  ];

  const individualColumns = [
    {
      key: 'studentName',
      header: 'Student',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.studentName}</p>
          <p className="text-xs text-slate-500">{row.studentEmail}</p>
        </div>
      ),
    },
    {
      key: 'studentCode',
      header: 'Student ID',
      render: (row) => <span className="text-xs font-medium text-slate-600">{row.studentCode || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'submittedAt',
      header: 'Submission Date',
      render: (row) =>
        row.submission ? (
          <span className="text-xs text-slate-600">{formatDateTime(row.submission.confirmedAt)}</span>
        ) : (
          <span className="text-xs text-slate-400">Not submitted</span>
        ),
    },
    {
      key: 'acknowledgedAt',
      header: 'Acknowledged',
      render: (row) =>
        row.submission?.acknowledgedAt ? (
          <span className="text-xs font-medium text-indigo-700">
            {formatDateTime(row.submission.acknowledgedAt)}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Assignment Monitoring</h2>
          <p className="mt-1 text-sm text-slate-500">
            Inspect submission and acknowledgment status across groups and individual students.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <label htmlFor="select-assignment" className="mb-1 block text-xs font-medium text-slate-500">
            Select assignment
          </label>
          <select
            id="select-assignment"
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setSearchQuery('');
              setStatusFilter('ALL');
            }}
            className="input-field py-2"
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.course?.code ? `[${a.course.code}] ` : ''}{a.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadProgress(selectedId)} />
      ) : loadingProgress || !progress ? (
        <TableSkeleton rows={4} />
      ) : (
        <>
          <div className="card p-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{progress.assignment.title}</h3>
                  <StatusBadge status={progress.assignment.submissionType || 'GROUP'} size="xs" />
                  {progress.assignment.course && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {progress.assignment.course.code}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Due {formatDateTime(progress.assignment.dueDate)} ·{' '}
                  {isIndividual
                    ? 'Individual student tracking'
                    : progress.assignment.targetAllStudents
                    ? 'All groups eligible'
                    : 'Targeted groups only'}
                </p>
              </div>
              <a
                href={progress.assignment.oneDriveLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary shrink-0 py-2 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open OneDrive Folder
              </a>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <ProgressBar
                value={progress.stats.completionRate}
                label={`${progress.stats.submittedCount} of ${progress.stats.totalEligibleGroups} ${isIndividual ? 'students' : 'groups'} submitted`}
                color={progress.stats.completionRate === 100 ? 'emerald' : 'brand'}
              />
              <ProgressBar
                value={progress.stats.acknowledgmentRate || 0}
                label={`${progress.stats.acknowledgedCount || 0} of ${progress.stats.submittedCount} submissions acknowledged`}
                color="emerald"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Submitted"
              value={progress.stats.submittedCount}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="Acknowledged"
              value={progress.stats.acknowledgedCount || 0}
              icon={ShieldCheck}
              tone="navy"
            />
            <StatCard title="Pending" value={progress.stats.pendingCount} icon={Clock} tone="brand" />
            <StatCard
              title="Overdue"
              value={progress.stats.overdueCount}
              icon={AlertTriangle}
              tone={progress.stats.overdueCount > 0 ? 'red' : 'slate'}
            />
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isIndividual ? 'Search student name or email...' : 'Search group or leader...'}
                className="input-field py-2 pl-9 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'PENDING', 'SUBMITTED', 'ACKNOWLEDGED', 'OVERDUE'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === s
                      ? 'bg-navy-900 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <DataTable
            columns={isIndividual ? individualColumns : groupColumns}
            rows={filteredRows}
            keyField={isIndividual ? 'studentId' : 'groupId'}
            emptyState={
              <EmptyState
                icon={Users}
                title="No matching records"
                description="Try adjusting your search query or status filter."
              />
            }
          />
        </>
      )}
    </div>
  );
}
