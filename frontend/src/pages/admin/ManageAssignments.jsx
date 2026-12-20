import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye, ExternalLink, FileText } from 'lucide-react';
import { assignmentAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import DataTable from '../../components/common/DataTable';
import ProgressBar from '../../components/common/ProgressBar';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { formatDate, getErrorMessage } from '../../utils/formatters';

export default function ManageAssignments() {
  const toast = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await assignmentAPI.list({
        search: search.trim() || undefined,
        limit: 100,
      });
      setAssignments(response.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load assignments.'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadAssignments, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadAssignments, search]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await assignmentAPI.remove(toDelete.id);
      toast.success(`Assignment "${toDelete.title}" deleted.`);
      setToDelete(null);
      await loadAssignments();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete assignment.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'title',
      header: 'Assignment',
      render: (row) => (
        <div className="max-w-xs">
          <p className="truncate font-semibold text-slate-900">{row.title}</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {row.targetAllStudents
              ? 'All groups'
              : `${row.targetedGroupCount} selected group${row.targetedGroupCount === 1 ? '' : 's'}`}
          </p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-800">{formatDate(row.dueDate)}</p>
          {row.isOverdue && (
            <span className="text-[11px] font-medium text-red-600">Past deadline</span>
          )}
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Submissions',
      render: (row) => (
        <div className="w-36">
          <ProgressBar
            value={row.completionRate}
            label={`${row.submittedCount}/${row.targetedGroupCount} groups`}
            size="sm"
            color={row.completionRate === 100 ? 'emerald' : 'brand'}
          />
        </div>
      ),
    },
    {
      key: 'oneDrive',
      header: 'Link',
      render: (row) => (
        <a
          href={row.oneDriveLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          OneDrive <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Link
            to={`/admin/monitoring?assignmentId=${row.id}`}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
            title="Monitor group submissions"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <Link
            to={`/admin/assignments/${row.id}/edit`}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
            title="Edit assignment"
          >
            <Pencil className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setToDelete(row)}
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
            title="Delete assignment"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Manage Assignments</h2>
          <p className="mt-1 text-sm text-slate-500">Create, edit, target, and monitor course assignments.</p>
        </div>
        <Link to="/admin/assignments/new" className="btn-primary">
          <Plus className="h-4 w-4" />
          Create Assignment
        </Link>
      </div>

      <div className="card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or description..."
            className="input-field py-2 pl-9"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAssignments} />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No assignments yet"
          description="Publish your first assignment with a OneDrive submission link."
          action={
            <Link to="/admin/assignments/new" className="btn-primary">
              <Plus className="h-4 w-4" />
              Create Assignment
            </Link>
          }
        />
      ) : (
        <DataTable columns={columns} rows={assignments} />
      )}

      <ConfirmationModal
        isOpen={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Delete assignment"
        message={
          toDelete
            ? `Are you sure you want to delete "${toDelete.title}"? This will also permanently remove its ${toDelete.submittedCount} recorded submission(s).`
            : ''
        }
        confirmLabel="Delete Assignment"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
