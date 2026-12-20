import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, History } from 'lucide-react';
import { submissionAPI } from '../../services/api';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, formatDateTime, getErrorMessage } from '../../utils/formatters';

export default function SubmissionHistory() {
  const [data, setData] = useState({ group: null, submissions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await submissionAPI.getMyGroup();
      setData(response.data.data || { group: null, submissions: [] });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load submission history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading) return <TableSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={loadHistory} />;

  const columns = [
    {
      key: 'assignment',
      header: 'Assignment',
      render: (row) => (
        <div>
          <Link
            to={`/student/assignments/${row.assignment.id}`}
            className="font-semibold text-slate-900 hover:text-brand-600"
          >
            {row.assignment.title}
          </Link>
          <p className="mt-0.5 text-xs text-slate-500">
            Due {formatDate(row.assignment.dueDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'confirmedBy',
      header: 'Confirmed By',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-800">{row.confirmedBy?.name}</p>
          <p className="text-xs text-slate-500">{row.confirmedBy?.studentId}</p>
        </div>
      ),
    },
    {
      key: 'confirmedAt',
      header: 'Confirmation Time',
      render: (row) => (
        <span className="text-xs text-slate-600">{formatDateTime(row.confirmedAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} size="xs" />,
    },
    {
      key: 'link',
      header: 'OneDrive',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <a
          href={row.assignment.oneDriveLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          Open <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Submission History</h2>
        <p className="mt-1 text-sm text-slate-500">
          {data.group
            ? `Confirmed submissions recorded for "${data.group.name}".`
            : 'Join or create a group to track your assignment submissions.'}
        </p>
      </div>

      {!data.group ? (
        <EmptyState
          icon={History}
          title="No group yet"
          description="You need to belong to an academic group to have confirmed submissions."
          action={
            <Link to="/student/group" className="btn-primary">
              Go to My Group
            </Link>
          }
        />
      ) : data.submissions.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No confirmed submissions yet"
          description="Once your group leader confirms an assignment submission, it will appear here with its timestamp."
          action={
            <Link to="/student/assignments" className="btn-primary">
              Browse Assignments
            </Link>
          }
        />
      ) : (
        <DataTable columns={columns} rows={data.submissions} />
      )}
    </div>
  );
}
