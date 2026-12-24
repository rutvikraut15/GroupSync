import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Plus,
  Activity,
  ClipboardCheck,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { adminAPI } from '../../services/api';
import StatCard from '../../components/common/StatCard';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import { formatRelativeTime, getErrorMessage } from '../../utils/formatters';

export default function AdminDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, analyticsRes] = await Promise.all([
        adminAPI.getDashboard(),
        adminAPI.getAnalytics(),
      ]);
      setDashboard(dashRes.data.data);
      setAnalytics(analyticsRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const { stats, courseAnalytics = [], recentActivities } = dashboard;
  const pieData = (analytics?.statusDistribution || []).filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Professor Overview</h2>
          <p className="mt-1 text-sm text-slate-500">
            Real-time submission metrics across {stats.totalGroups} active group{stats.totalGroups === 1 ? '' : 's'} and {stats.totalStudents} students.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/admin/monitoring" className="btn-secondary">
            <ClipboardCheck className="h-4 w-4" />
            Monitor Submissions
          </Link>
          <Link to="/admin/assignments/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            Create Assignment
          </Link>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard title="Courses" value={stats.totalCourses ?? 0} icon={BookOpen} tone="navy" />
        <StatCard title="Students" value={stats.totalStudents} icon={GraduationCap} tone="slate" />
        <StatCard title="Assignments" value={stats.totalAssignments} icon={FileText} tone="brand" />
        <StatCard
          title="Submitted"
          value={stats.completedSubmissions}
          subtitle={`${stats.completionRate}% rate`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Acknowledged"
          value={stats.acknowledgedSubmissions ?? 0}
          subtitle={`${stats.acknowledgmentRate ?? 0}% of submitted`}
          icon={ShieldCheck}
          tone="brand"
        />
        <StatCard
          title="Overdue"
          value={stats.overdueSubmissions}
          subtitle={`${stats.pendingSubmissions} pending`}
          icon={AlertTriangle}
          tone={stats.overdueSubmissions > 0 ? 'red' : 'slate'}
        />
      </div>

      {/* Course-wise Analytics */}
      {courseAnalytics.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Course-wise Analytics</h3>
            <Link to="/admin/courses" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage courses
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {courseAnalytics.map((course) => (
              <Link
                key={course.id}
                to={`/admin/courses/${course.id}`}
                className="card p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-navy-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {course.code}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">{course.completionRate}%</span>
                </div>
                <h4 className="mt-2.5 text-sm font-semibold text-slate-900">{course.name}</h4>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>{course.enrolledStudentsCount} students</span>
                  <span>·</span>
                  <span>{course.assignmentCount} assignments</span>
                  <span>·</span>
                  <span>{course.acknowledgedCount} ack.</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Submission Status by Assignment</h3>
              <p className="text-xs text-slate-500">Completed, pending, and overdue group confirmations</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Full analytics
            </Link>
          </div>
          {analytics?.assignmentCompletion?.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.assignmentCompletion} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="title" tick={{ fontSize: 11, fill: '#64748b' }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="completed" name="Submitted" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="overdue" name="Overdue" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              Publish assignments to view submission statistics.
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="text-base font-semibold text-slate-900">Overall Breakdown</h3>
          <p className="text-xs text-slate-500">Submitted vs pending vs overdue</p>
          {pieData.length > 0 ? (
            <div className="mt-2 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-400">
              No submission data yet.
            </div>
          )}
        </div>
      </div>

      {/* Group performance & recent activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Group Performance</h3>
            <Link to="/admin/groups" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage groups
            </Link>
          </div>
          {analytics?.groupPerformance?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead>
                  <tr className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Group</th>
                    <th className="pb-3 pr-4">Completed</th>
                    <th className="pb-3 pr-4">Pending</th>
                    <th className="pb-3 pr-4">Overdue</th>
                    <th className="pb-3 text-right">Completion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.groupPerformance.map((group) => (
                    <tr key={group.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">{group.name}</td>
                      <td className="py-3 pr-4 text-emerald-700">{group.completed}</td>
                      <td className="py-3 pr-4 text-brand-700">{group.pending}</td>
                      <td className="py-3 pr-4 text-red-600">{group.overdue}</td>
                      <td className="py-3 text-right font-semibold text-slate-900">
                        {group.completionRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No student groups created yet.</p>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-600" />
            <h3 className="text-sm font-semibold text-slate-900">Recent Platform Activity</h3>
          </div>
          <ul className="mt-4 space-y-3">
            {recentActivities.slice(0, 7).map((item) => (
              <li key={item.id} className="flex items-start gap-2.5 text-xs">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                <div className="min-w-0">
                  <p className="leading-snug text-slate-700">{item.description}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{formatRelativeTime(item.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
