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
  ShieldCheck,
  Users,
  BookOpen,
  Crown,
  Loader2,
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

  const [submissionNotes, setSubmissionNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [ackOpen, setAckOpen] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);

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
      await submissionAPI.submit(assignment.id, submissionNotes.trim());
      setConfirmOpen(false);
      setSubmissionNotes('');
      toast.success(
        assignment.submissionType === 'INDIVIDUAL'
          ? 'Individual assignment submitted successfully!'
          : 'Group submission confirmed successfully!'
      );
      await loadAssignment();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit assignment.'));
    } finally {
      setConfirming(false);
    }
  };

  const handleAcknowledge = async () => {
    if (!assignment?.submission?.id) return;
    setAcknowledging(true);
    try {
      await submissionAPI.acknowledge(assignment.submission.id);
      setAckOpen(false);
      toast.success(
        assignment.submissionType === 'INDIVIDUAL'
          ? 'Submission acknowledged successfully!'
          : 'Group submission acknowledged! All group members can now see this status.'
      );
      await loadAssignment();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to acknowledge submission.'));
    } finally {
      setAcknowledging(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAssignment} />;

  const isIndividual = assignment.submissionType === 'INDIVIDUAL';
  const hasSubmission = Boolean(assignment.submission);
  const isAcknowledged =
    assignment.status === 'ACKNOWLEDGED' ||
    assignment.submission?.status === 'ACKNOWLEDGED' ||
    Boolean(assignment.submission?.acknowledgedAt);
  const isOverdue = assignment.status === 'OVERDUE';
  const isLeader = assignment.myGroupRole === 'LEADER';
  const canAct = isIndividual || isLeader;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={assignment.course ? `/student/courses/${assignment.course.id}` : '/student/assignments'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {assignment.course ? `Back to ${assignment.course.code}` : 'Back to assignments'}
        </Link>
        {assignment.course && (
          <Link
            to={`/student/courses/${assignment.course.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {assignment.course.code} — {assignment.course.name}
          </Link>
        )}
      </div>

      {/* Main Details Card */}
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={assignment.status} />
            <StatusBadge status={assignment.submissionType || 'GROUP'} />
            {!isIndividual && (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {assignment.targetAllStudents ? 'All Groups' : 'Targeted Group'}
              </span>
            )}
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
              hasSubmission ? 'text-emerald-600' : isOverdue ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {isAcknowledged
              ? 'Submitted & acknowledged'
              : hasSubmission
              ? 'Submitted — awaiting acknowledgment'
              : getRemainingTimeLabel(assignment.dueDate)}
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
          <span className="text-xs text-slate-400">
            Created {formatDateTime(assignment.createdAt)}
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
                Upload your completed files to the official OneDrive folder. Opening the link alone does not mark the assignment complete.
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

      {/* Group Members Panel (for GROUP assignments) */}
      {!isIndividual && assignment.group && (
        <div className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-brand-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Group: {assignment.group.name}
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              {assignment.group.members.length} member{assignment.group.members.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {assignment.group.members.map((member) => (
              <div
                key={member.id}
                className={`flex items-center justify-between rounded-lg border p-3 ${
                  member.role === 'LEADER'
                    ? 'border-amber-200 bg-amber-50/60'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{member.user.name}</p>
                  <p className="truncate text-xs text-slate-500">{member.user.studentId || member.user.email}</p>
                </div>
                {member.role === 'LEADER' ? (
                  <span className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    <Crown className="h-3 w-3" />
                    Leader
                  </span>
                ) : (
                  <span className="ml-2 shrink-0 text-[11px] font-medium text-slate-500">Member</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 2: Submission Verification Section */}
      <div className="card p-6 sm:p-8">
        <h3 className="text-base font-semibold text-slate-900">
          Step 2: {isIndividual ? 'Individual Submission' : 'Group Submission Verification'}
        </h3>

        {hasSubmission && assignment.submission ? (
          <div className="mt-4 flex items-start gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-900">
                {isIndividual ? 'Your submission has been recorded' : 'Submission confirmed for your group'}
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                Submitted by <strong>{assignment.submission.confirmedBy?.name}</strong>
                {assignment.submission.confirmedBy?.studentId
                  ? ` (${assignment.submission.confirmedBy.studentId})`
                  : ''}{' '}
                on {formatDateTime(assignment.submission.confirmedAt)}.
              </p>
              {assignment.submission.submissionContent && (
                <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-700">
                  Note: {assignment.submission.submissionContent}
                </p>
              )}
            </div>
          </div>
        ) : !isIndividual && !assignment.hasGroup ? (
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
        ) : !canAct ? (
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
          <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Submission notes or reference link (optional)
              </label>
              <textarea
                rows={2}
                value={submissionNotes}
                onChange={(e) => setSubmissionNotes(e.target.value)}
                placeholder="Add a brief note about your uploaded files..."
                className="input-field"
              />
            </div>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-600">
                {isIndividual
                  ? 'Confirm once you have uploaded your work to OneDrive.'
                  : 'As the group leader, confirming will record this assignment as submitted for your entire group.'}
              </p>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isIndividual ? 'Submit Assignment' : 'Yes, I have submitted'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Submission Acknowledgment Section */}
      {hasSubmission && (
        <div className="card p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">
              Step 3: {isIndividual ? 'Acknowledgment' : 'Shared Group Acknowledgment'}
            </h3>
          </div>

          {isAcknowledged ? (
            <div className="mt-4 flex items-start gap-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-indigo-900">
                  {isIndividual ? 'Submission acknowledged' : 'Group submission acknowledged'}
                </p>
                <p className="mt-1 text-sm text-indigo-800">
                  Acknowledged by <strong>{assignment.submission.acknowledgedBy?.name || assignment.submission.confirmedBy?.name}</strong>
                  {assignment.submission.acknowledgedAt
                    ? ` on ${formatDateTime(assignment.submission.acknowledgedAt)}`
                    : ''}
                  .
                  {!isIndividual && ' This acknowledgment is shared with all members of your group.'}
                </p>
              </div>
            </div>
          ) : !canAct ? (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Acknowledgment restricted to group leader</p>
                <p className="mt-1 text-xs text-amber-800">
                  Only the assigned group leader can acknowledge this group submission. As soon as your leader acknowledges it, the updated status will appear here for all group members.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Ready to formally acknowledge this submission?
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {isIndividual
                    ? 'Acknowledging confirms your submission is final and complete.'
                    : 'As the group leader, your acknowledgment is stored in the database and immediately shared across all group members.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAckOpen(true)}
                disabled={acknowledging}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-indigo-700 disabled:opacity-60"
              >
                {acknowledging ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                Acknowledge Submission
              </button>
            </div>
          )}
        </div>
      )}

      {/* Submission Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmission}
        title={isIndividual ? 'Confirm individual submission' : 'Confirm group submission'}
        message={
          isIndividual
            ? 'Are you sure you have uploaded your completed assignment to OneDrive?'
            : 'Are you sure your group has uploaded the completed assignment to OneDrive? This action will mark the group submission as complete.'
        }
        confirmLabel="Confirm Submission"
        cancelLabel="Cancel"
        variant="success"
        loading={confirming}
      >
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Assignment: <strong className="text-slate-900">{assignment.title}</strong>
        </div>
      </ConfirmationModal>

      {/* Acknowledgment Modal */}
      <ConfirmationModal
        isOpen={ackOpen}
        onClose={() => setAckOpen(false)}
        onConfirm={handleAcknowledge}
        title={isIndividual ? 'Acknowledge submission' : 'Acknowledge group submission'}
        message={
          isIndividual
            ? 'Please confirm that you acknowledge your submission for this assignment.'
            : 'Your acknowledgment will be saved and immediately visible to all members of your group. This action cannot be undone.'
        }
        confirmLabel="Acknowledge"
        cancelLabel="Cancel"
        variant="success"
        loading={acknowledging}
      >
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Assignment: <strong className="text-slate-900">{assignment.title}</strong>
        </div>
      </ConfirmationModal>
    </div>
  );
}
