import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, AlertTriangle, ExternalLink, Users } from 'lucide-react';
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

  if (loadingList) return <DashboardSkeleton />;
  if (assignments.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No assignments to monitor"
        description="Publish an assignment first to track group-wise submission status."
      />
    );
  }

  const columns = [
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
      header: 'Confirmed By',
      render: (row) =>
        row.submission ? (
          <div>
            <p className="text-sm text-slate-800">{row.submission.confirmedBy?.name}</p>
            <p className="text-xs text-slate-500">{row.submission.confirmedBy?.studentId}</p>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Not submitted</span>
        ),
    },
    {
      key: 'confirmedAt',
      header: 'Timestamp',
      render: (row) =>
        row.submission ? (
          <span className="text-xs text-slate-600">{formatDateTime(row.submission.confirmedAt)}</span>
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
            Inspect group-by-group submission status and identify teams that have not confirmed.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <label htmlFor="select-assignment" className="mb-1 block text-xs font-medium text-slate-500">
            Select assignment
          </label>
          <select
            id="select-assignment"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="input-field py-2"
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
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
                <h3 className="text-base font-semibold text-slate-900">{progress.assignment.title}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Due {formatDateTime(progress.assignment.dueDate)} ·{' '}
                  {progress.assignment.targetAllStudents ? 'All groups eligible' : 'Targeted groups only'}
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
            <div className="mt-4">
              <ProgressBar
                value={progress.stats.completionRate}
                label={`${progress.stats.submittedCount} of ${progress.stats.totalEligibleGroups} eligible groups submitted`}
                color={progress.stats.completionRate === 100 ? 'emerald' : 'brand'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title="Submitted"
              value={progress.stats.submittedCount}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard title="Pending" value={progress.stats.pendingCount} icon={Clock} tone="brand" />
            <StatCard
              title="Overdue"
              value={progress.stats.overdueCount}
              icon={AlertTriangle}
              tone={progress.stats.overdueCount > 0 ? 'red' : 'slate'}
            />
          </div>

          <DataTable
            columns={columns}
            rows={progress.groupStatuses}
            keyField="groupId"
            emptyState={
              <EmptyState
                icon={Users}
                title="No eligible groups"
                description="No student groups are currently targeted by this assignment."
              />
            }
          />
        </>
      )}
    </div>
  );
}
