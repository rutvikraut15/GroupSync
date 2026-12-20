import React, { useCallback, useEffect, useState } from 'react';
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
import { CheckCircle2, Clock, AlertTriangle, TrendingUp } from 'lucide-react';
import { adminAPI } from '../../services/api';
import StatCard from '../../components/common/StatCard';
import ProgressBar from '../../components/common/ProgressBar';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import { getErrorMessage } from '../../utils/formatters';

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminAPI.getAnalytics();
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAnalytics} />;

  const pieData = data.statusDistribution.filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Analytics & Reports</h2>
        <p className="mt-1 text-sm text-slate-500">
          Comprehensive submission trends computed directly from PostgreSQL records.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Completion Rate"
          value={`${data.summary.overallCompletionRate}%`}
          icon={TrendingUp}
          tone="navy"
        />
        <StatCard
          title="Completed"
          value={data.summary.totalCompleted}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard title="Pending" value={data.summary.totalPending} icon={Clock} tone="brand" />
        <StatCard
          title="Overdue"
          value={data.summary.totalOverdue}
          icon={AlertTriangle}
          tone={data.summary.totalOverdue > 0 ? 'red' : 'slate'}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h3 className="text-base font-semibold text-slate-900">Assignment Completion Overview</h3>
          <p className="text-xs text-slate-500">Percentage of eligible groups that confirmed each assignment</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.assignmentCompletion} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="title" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Completion Rate']}
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                />
                <Bar dataKey="completionRate" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-base font-semibold text-slate-900">Submitted vs Pending vs Overdue</h3>
          <p className="text-xs text-slate-500">Distribution across all expected group submissions</p>
          <div className="mt-4 h-72 w-full">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={62}
                    outerRadius={94}
                    paddingAngle={3}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No submission records yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Group-wise Performance Chart + Breakdown */}
      <div className="card p-6">
        <h3 className="text-base font-semibold text-slate-900">Group-wise Submission Performance</h3>
        <p className="text-xs text-slate-500">Comparison of completed, pending, and overdue assignments per group</p>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.groupPerformance} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed" name="Submitted" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overdue" name="Overdue" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-4">
            {data.groupPerformance.map((group) => (
              <div key={group.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">{group.name}</p>
                  <span className="text-xs text-slate-500">
                    {group.completed}/{group.assigned} submitted
                  </span>
                </div>
                <ProgressBar
                  value={group.completionRate}
                  showPercentage
                  size="sm"
                  color={group.completionRate === 100 ? 'emerald' : group.overdue > 0 ? 'amber' : 'brand'}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
