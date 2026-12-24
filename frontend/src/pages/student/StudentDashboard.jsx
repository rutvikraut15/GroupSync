import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Users,
  ArrowRight,
  Calendar,
  Activity,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { studentAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import ProgressBar from '../../components/common/ProgressBar';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import EmptyState from '../../components/common/EmptyState';
import {
  formatDate,
  formatRelativeTime,
  getErrorMessage,
  getRemainingTimeLabel,
} from '../../utils/formatters';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await studentAPI.getDashboard();
      setData(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const { stats, enrolledCourses = [], currentGroup, upcomingDeadlines, recentActivities } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="card overflow-hidden bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-brand-300">
              Student Overview
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {currentGroup
                ? `Active in "${currentGroup.name}" as ${currentGroup.memberRole.toLowerCase()} · ${currentGroup.memberCount} member${currentGroup.memberCount === 1 ? '' : 's'}`
                : 'You are not in a group yet. Create one to start confirming assignment submissions.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {!currentGroup ? (
              <Link
                to="/student/group"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-500"
              >
                <Users className="h-4 w-4" />
                Create a Group
              </Link>
            ) : (
              <Link
                to="/student/assignments"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-navy-950 shadow-sm transition-colors hover:bg-slate-100"
              >
                Browse Assignments
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Enrolled Courses"
          value={stats.totalCourses ?? enrolledCourses.length}
          subtitle="Active semester"
          icon={GraduationCap}
          tone="navy"
        />
        <StatCard
          title="Total Assignments"
          value={stats.totalAssignments}
          subtitle="Individual & group"
          icon={BookOpen}
          tone="slate"
        />
        <StatCard
          title="Submitted"
          value={stats.completedAssignments}
          subtitle={`${stats.progressPercentage}% overall progress`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Acknowledged"
          value={stats.acknowledgedAssignments ?? 0}
          subtitle="Verified complete"
          icon={ShieldCheck}
          tone="brand"
        />
        <StatCard
          title="Pending / Overdue"
          value={stats.pendingAssignments + stats.overdueAssignments}
          subtitle={`${stats.overdueAssignments} overdue`}
          icon={stats.overdueAssignments > 0 ? AlertTriangle : Clock}
          tone={stats.overdueAssignments > 0 ? 'red' : 'slate'}
        />
      </div>

      {/* Enrolled Courses Cards */}
      {enrolledCourses.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Enrolled Courses</h3>
            <Link to="/student/courses" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              View all courses
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {enrolledCourses.slice(0, 6).map((course) => (
              <Link
                key={course.id}
                to={`/student/courses/${course.id}`}
                className="card group flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-navy-900 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">
                      {course.code}
                    </span>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-brand-600" />
                  </div>
                  <h4 className="mt-3 text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                    {course.name}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">{course.professor?.name}</p>
                </div>
                <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  {course.assignmentCount} assignment{course.assignmentCount === 1 ? '' : 's'}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Progress & Current Group */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Assignment Progress</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Overall group completion across all assigned coursework
              </p>
            </div>
            <span className="text-2xl font-semibold text-navy-900">{stats.progressPercentage}%</span>
          </div>
          <div className="mt-4">
            <ProgressBar
              value={stats.progressPercentage}
              label={`${stats.completedAssignments} of ${stats.totalAssignments} assignments confirmed`}
              showPercentage={false}
              size="lg"
              color={stats.progressPercentage === 100 ? 'emerald' : 'brand'}
            />
          </div>

          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">Upcoming Deadlines</h4>
              <Link
                to="/student/assignments"
                className="text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                View all
              </Link>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="All caught up!"
                description="Your group has no pending or overdue assignments right now."
              />
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80">
                {upcomingDeadlines.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/student/assignments/${item.id}`}
                          className="truncate text-sm font-semibold text-slate-900 hover:text-brand-600"
                        >
                          {item.title}
                        </Link>
                        <StatusBadge status={item.status} size="xs" />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(item.dueDate)}
                        </span>
                        <span className={item.status === 'OVERDUE' ? 'font-medium text-red-600' : ''}>
                          {getRemainingTimeLabel(item.dueDate)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={item.oneDriveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        OneDrive
                      </a>
                      <Link
                        to={`/student/assignments/${item.id}`}
                        className="btn-primary px-3 py-1.5 text-xs"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Current group + Recent activity */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Current Group</h3>
              <Link to="/student/group" className="text-xs font-medium text-brand-600 hover:text-brand-700">
                Manage
              </Link>
            </div>
            {currentGroup ? (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-900">{currentGroup.name}</p>
                  <StatusBadge status={currentGroup.memberRole} size="xs" />
                </div>
                {currentGroup.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">{currentGroup.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {currentGroup.members.slice(0, 4).map((member) => (
                    <span
                      key={member.id}
                      className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700"
                    >
                      {member.user.name.split(' ')[0]}
                      {member.role === 'LEADER' ? ' ★' : ''}
                    </span>
                  ))}
                  {currentGroup.memberCount > 4 && (
                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-500">
                      +{currentGroup.memberCount - 4} more
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <Users className="mx-auto h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs text-slate-600">No active group yet.</p>
                <Link to="/student/group" className="btn-accent mt-3 px-3 py-1.5 text-xs">
                  Create Group
                </Link>
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand-600" />
              <h3 className="text-sm font-semibold text-slate-900">Recent Activity</h3>
            </div>
            {recentActivities.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No recent activity yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {recentActivities.slice(0, 6).map((act) => (
                  <li key={act.id} className="flex items-start gap-2.5 text-xs">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    <div className="min-w-0 flex-1">
                      <p className="leading-snug text-slate-700">{act.description}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatRelativeTime(act.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
