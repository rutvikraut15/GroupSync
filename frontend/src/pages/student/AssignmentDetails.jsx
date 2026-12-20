import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  CheckCircle2,
  User,
  Clock,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { assignmentAPI, submissionAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import {
  formatDateTime,
  getErrorMessage,
  getRemainingTimeLabel,
} from '../../utils/formatters';

export default function AssignmentDetails() {
  const { id } = useParams();
  const toast = useToast();

  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loadAssignment = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await assignmentAPI.getById(id);
      setAssignment(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load assignment details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAssignment();
  }, [loadAssignment]);

  const handleConfirmSubmission = async () => {
    setConfirming(true);
    try {
      await submissionAPI.confirm(assignment.id);
      setConfirmOpen(false);
      toast.success('Group submission confirmed successfully!');
      await loadAssignment();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to confirm submission.'));
    } finally {
      setConfirming(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAssignment} />;

  const isSubmitted = assignment.status === 'SUBMITTED';
  const isOverdue = assignment.status === 'OVERDUE';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/student/assignments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to assignments
      </Link>

      {/* Main Details Card */}
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={assignment.status} />
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {assignment.targetAllStudents ? 'All Groups' : 'Targeted Group'}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              isSubmitted ? 'text-emerald-600' : isOverdue ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {isSubmitted ? 'Submission complete' : getRemainingTimeLabel(assignment.dueDate)}
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">{assignment.title}</h2>

        <div className="mt-4 flex flex-wrap gap-5 border-b border-slate-100 pb-5 text-sm text-slate-600">
          <span className="inline-flex items-center gap-2">
            <User className="h-4 w-4 text-slate-400" />
            {assignment.createdBy?.name || 'Professor'}
          </span>
          <span className="inline-flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            Due {formatDateTime(assignment.dueDate)}
          </span>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-slate-900">Instructions & Description</h3>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {assignment.description}
          </p>
        </div>

        {/* OneDrive Link Card */}
        <div className="mt-6 rounded-xl border border-brand-100 bg-brand-50/60 p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy-900">Step 1: Upload to OneDrive</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Upload your group&apos;s completed files to the official OneDrive folder. Opening the link alone does not mark the assignment complete.
              </p>
            </div>
            <a
              href={assignment.oneDriveLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-accent shrink-0"
            >
              <ExternalLink className="h-4 w-4" />
              Open OneDrive Link
            </a>
          </div>
        </div>
      </div>

      {/* Submission Verification Section */}
      <div className="card p-6 sm:p-8">
        <h3 className="text-base font-semibold text-slate-900">Step 2: Group Submission Verification</h3>

        {isSubmitted && assignment.submission ? (
          <div className="mt-4 flex items-start gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Submission confirmed for your group
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                Confirmed by <strong>{assignment.submission.confirmedBy?.name}</strong>
                {assignment.submission.confirmedBy?.studentId
                  ? ` (${assignment.submission.confirmedBy.studentId})`
                  : ''}{' '}
                on {formatDateTime(assignment.submission.confirmedAt)}.
              </p>
            </div>
          </div>
        ) : !assignment.hasGroup ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
            <Users className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Group membership required</p>
              <p className="mt-1 text-xs text-amber-800">
                Submissions are tracked per group. Create or join a group in{' '}
                <Link to="/student/group" className="font-semibold underline">
                  My Group
                </Link>{' '}
                before confirming submission.
              </p>
            </div>
          </div>
        ) : assignment.myGroupRole !== 'LEADER' ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
            <div>
              <p className="font-semibold text-slate-900">Awaiting group leader confirmation</p>
              <p className="mt-1 text-xs text-slate-600">
                Only your group leader can confirm that your team has uploaded the completed assignment to OneDrive.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Already uploaded your group&apos;s files to OneDrive?
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                As the group leader, confirming will permanently record this assignment as submitted for your entire group.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:ring-offset-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              Yes, I have submitted
            </button>
          </div>
        )}
      </div>

      {/* Two-step verification modal */}
      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmission}
        title="Confirm group submission"
        message="Are you sure your group has uploaded the completed assignment to OneDrive? This action will mark the group submission as complete."
        confirmLabel="Confirm Submission"
        cancelLabel="Cancel"
        variant="success"
        loading={confirming}
      >
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Assignment: <strong className="text-slate-900">{assignment.title}</strong>
        </div>
      </ConfirmationModal>
    </div>
  );
}
