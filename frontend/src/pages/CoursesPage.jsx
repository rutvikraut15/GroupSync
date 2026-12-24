import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Users, FileText, ArrowRight, Plus, X, Loader2 } from 'lucide-react';
import { courseAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { DashboardSkeleton } from '../components/common/LoadingSkeleton';
import ErrorState from '../components/common/ErrorState';
import EmptyState from '../components/common/EmptyState';
import { getErrorMessage } from '../utils/formatters';

export default function CoursesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'ADMIN';
  const basePath = isAdmin ? '/admin/courses' : '/student/courses';

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', description: '' });

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await courseAPI.list();
      setCourses(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load courses.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      toast.error('Course code and name are required.');
      return;
    }
    setCreating(true);
    try {
      await courseAPI.create(form);
      toast.success('Course created successfully.');
      setModalOpen(false);
      setForm({ code: '', name: '', description: '' });
      await loadCourses();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create course.'));
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadCourses} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isAdmin ? 'My Courses' : 'Enrolled Courses'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Manage your assigned courses, view enrolled students, and track assignment progress.'
              : 'Browse your enrolled courses and jump straight into their assignments.'}
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Course
          </button>
        )}
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={isAdmin ? 'No courses yet' : 'Not enrolled in any courses'}
          description={
            isAdmin
              ? 'Create your first course to organize assignments and track student progress.'
              : 'Your professor will enroll you in courses soon.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <Link
              key={course.id}
              to={`${basePath}/${course.id}`}
              className="card group flex flex-col justify-between p-6 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md bg-navy-900 px-2.5 py-1 text-xs font-semibold tracking-wide text-white">
                    {course.code}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-brand-600" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900 group-hover:text-brand-700">
                  {course.name}
                </h3>
                {course.description && (
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">{course.description}</p>
                )}
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="text-xs font-medium text-slate-500">
                  Professor: <span className="text-slate-800">{course.professor?.name}</span>
                </p>
                <div className="mt-3 flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-brand-600" />
                    {course.assignmentCount} assignment{course.assignmentCount === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-emerald-600" />
                    {course.enrolledStudentsCount} student{course.enrolledStudentsCount === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Create New Course</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Course Code *</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. CS404"
                  className="input-field uppercase"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Course Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Cloud Native Engineering"
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short overview of course topics..."
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
