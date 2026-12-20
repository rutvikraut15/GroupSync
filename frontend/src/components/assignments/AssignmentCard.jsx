import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ExternalLink, ArrowRight, UserCheck, Clock } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import { formatDate, getRemainingTimeLabel } from '../../utils/formatters';

export default function AssignmentCard({ assignment }) {
  const remaining = getRemainingTimeLabel(assignment.dueDate);
  const isSubmitted = assignment.status === 'SUBMITTED';
  const isOverdue = assignment.status === 'OVERDUE';

  return (
    <div className="card flex flex-col p-5 transition-all hover:border-slate-300 hover:shadow-card-hover">
      <div className="flex items-start justify-between gap-3">
        <StatusBadge status={assignment.status} />
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium ${
            isSubmitted ? 'text-emerald-600' : isOverdue ? 'text-red-600' : 'text-slate-500'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          {isSubmitted ? 'Completed' : remaining}
        </span>
      </div>

      <Link to={`/student/assignments/${assignment.id}`} className="group mt-3">
        <h3 className="line-clamp-1 text-base font-semibold text-slate-900 group-hover:text-brand-600">
          {assignment.title}
        </h3>
      </Link>

      <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
        {assignment.description}
      </p>

      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            Due {formatDate(assignment.dueDate)}
          </span>
          <span className="truncate font-medium text-slate-600">
            {assignment.createdBy?.name || 'Professor'}
          </span>
        </div>

        {isSubmitted && assignment.submission?.confirmedBy && (
          <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-700">
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Confirmed by {assignment.submission.confirmedBy.name}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <a
          href={assignment.oneDriveLink}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary flex-1 py-2 text-xs"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          OneDrive
        </a>
        <Link to={`/student/assignments/${assignment.id}`} className="btn-primary flex-1 py-2 text-xs">
          Details
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
