import React, { useCallback, useEffect, useState } from 'react';
import { Search, BookOpen } from 'lucide-react';
import { assignmentAPI } from '../../services/api';
import AssignmentCard from '../../components/assignments/AssignmentCard';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import { getErrorMessage } from '../../utils/formatters';

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'PENDING', label: 'Pending' },
  { key: 'SUBMITTED', label: 'Submitted' },
  { key: 'OVERDUE', label: 'Overdue' },
];

export default function BrowseAssignments() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('dueDate_asc');

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await assignmentAPI.list({
        status: status === 'ALL' ? undefined : status,
        search: search.trim() || undefined,
        sort,
        limit: 50,
      });
      setAssignments(response.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load assignments.'));
    } finally {
      setLoading(false);
    }
  }, [status, search, sort]);

  useEffect(() => {
    const timer = setTimeout(loadAssignments, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [loadAssignments, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Course Assignments</h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse assigned coursework, access OneDrive links, and confirm group submissions.
          </p>
        </div>

        {/* Sort selector */}
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="input-field w-full sm:w-48"
          aria-label="Sort assignments"
        >
          <option value="dueDate_asc">Due date (soonest)</option>
          <option value="dueDate_desc">Due date (latest)</option>
          <option value="newest">Recently published</option>
          <option value="title_asc">Title (A–Z)</option>
        </select>
      </div>

      {/* Filters & Search */}
      <div className="card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter assignments by status">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={status === tab.key}
              onClick={() => setStatus(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all ${
                status === tab.key
                  ? 'bg-navy-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assignments..."
            className="input-field py-2 pl-9"
            aria-label="Search assignments"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAssignments} />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No assignments found"
          description={
            search || status !== 'ALL'
              ? 'Try adjusting your search query or switching status filters.'
              : 'Your professor has not published any assignments for your group yet.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {assignments.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} />
          ))}
        </div>
      )}
    </div>
  );
}
