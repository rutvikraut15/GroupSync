import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  FileText,
  Users,
  User,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { courseAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';
import ProgressBar from '../components/common/ProgressBar';
import { DashboardSkeleton } from '../components/common/LoadingSkeleton';
import ErrorState from '../components/common/ErrorState';
import EmptyState from '../components/common/EmptyState';
import { formatDateTime, getErrorMessage, getRemainingTimeLabel } from '../utils/formatters';

export default function CourseDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const coursesPath = isAdmin ? '/admin/courses' : '/student/courses';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await courseAPI.getAssignments(id);
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load course details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadCourse} />;

  const { course, assignments } = data;

  return (
    <div className="space-y-6">
      <Link
        to={coursesPath}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to courses
      </Link>

      {/* Course Header */}
      <div className="card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <span className="inline-flex items-center rounded-md bg-navy-900 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
              {course.code}
            </span>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
              {course.name}
            </h2>
            {course.description && (
              <p className="mt-1.5 max-w-3xl text-sm text-slate-600">{course.description}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-5 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-4 w-4 text-slate-400" />
                {course.professor?.name} ({course.professor?.email})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                {course.enrolledStudentsCount} enrolled student{course.enrolledStudentsCount === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-slate-400" />
                {assignments.length} assignment{assignments.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {isAdmin && (
            <Link to={`/admin/assignments/new?courseId=${course.id}`} className="btn-primary shrink-0">
              <Plus className="h-4 w-4" />
              New Assignment
            </Link>
          )}
        </div>
      </div>

      {/* Assignments List */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">Course Assignments</h3>

        {assignments.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No assignments yet"
            description="No assignments have been published for this course yet."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {assignments.map((assignment) => {
              const targetUrl = isAdmin
                ? `/admin/monitoring?assignmentId=${assignment.id}`
                : `/student/assignments/${assignment.id}`;

              return (
                <div key={assignment.id} className="card p-5 transition-colors hover:border-brand-200">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={targetUrl}
                          className="text-base font-semibold text-slate-900 hover:text-brand-600"
                        >
                          {assignment.title}
                        </Link>
                        <StatusBadge status={assignment.submissionType || 'GROUP'} size="xs" />
                        {!isAdmin && <StatusBadge status={assignment.status} size="xs" />}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                        {assignment.description}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          Due {formatDateTime(assignment.dueDate)}
                        </span>
                        <span className={assignment.status === 'OVERDUE' || (isAdmin && assignment.isOverdue) ? 'font-medium text-red-600' : ''}>
                          {getRemainingTimeLabel(assignment.dueDate)}
                        </span>
                      </div>

                      {isAdmin && (
                        <div className="mt-3 max-w-md">
                          <ProgressBar
                            value={assignment.completionRate || 0}
                            label={`${assignment.submittedCount}/${assignment.totalExpected} submitted · ${assignment.acknowledgedCount || 0} acknowledged`}
                            color={assignment.completionRate === 100 ? 'emerald' : 'brand'}
                            size="sm"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isAdmin && (
                        <Link
                          to={`/admin/assignments/${assignment.id}/edit`}
                          className="btn-secondary px-3 py-2 text-xs"
                        >
                          Edit
                        </Link>
                      )}
                      <Link to={targetUrl} className="btn-primary px-3.5 py-2 text-xs">
                        {isAdmin ? 'Monitor Progress' : 'View Assignment'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
