import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Loader2, Save, Link as LinkIcon, Calendar } from 'lucide-react';
import { assignmentAPI, courseAPI, groupAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import FormInput from '../../components/common/FormInput';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import { getErrorMessage, toDateTimeLocalValue } from '../../utils/formatters';

const assignmentSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(3000),
  dueDate: z.string().min(1, 'Due date is required.'),
  oneDriveLink: z
    .string()
    .trim()
    .url('Enter a valid URL including https://')
    .refine((val) => val.startsWith('https://') || val.startsWith('http://'), 'URL must start with https:// or http://'),
});

export default function AssignmentFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [groups, setGroups] = useState([]);
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(searchParams.get('courseId') || '');
  const [submissionType, setSubmissionType] = useState('GROUP');
  const [targetAllStudents, setTargetAllStudents] = useState(true);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [targetError, setTargetError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: '',
      description: '',
      dueDate: '',
      oneDriveLink: '',
    },
  });

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setError(null);
      try {
        const [groupsRes, coursesRes] = await Promise.all([
          groupAPI.list({ limit: 100 }),
          courseAPI.list(),
        ]);
        setGroups(groupsRes.data.data || []);
        setCourses(coursesRes.data.data || []);

        if (isEdit) {
          const assignmentRes = await assignmentAPI.getById(id);
          const a = assignmentRes.data.data;
          reset({
            title: a.title,
            description: a.description,
            dueDate: toDateTimeLocalValue(a.dueDate),
            oneDriveLink: a.oneDriveLink,
          });
          setCourseId(a.courseId || a.course?.id || '');
          setSubmissionType(a.submissionType || 'GROUP');
          setTargetAllStudents(Boolean(a.targetAllStudents));
          setSelectedGroupIds((a.targets || []).filter((t) => t.groupId).map((t) => t.groupId));
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load form data.'));
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [id, isEdit, reset]);

  const toggleGroup = (groupId) => {
    setTargetError('');
    setSelectedGroupIds((prev) =>
      prev.includes(groupId) ? prev.filter((item) => item !== groupId) : [...prev, groupId]
    );
  };

  const onSubmit = async (values) => {
    if (!targetAllStudents && selectedGroupIds.length === 0) {
      setTargetError('Please select at least one group or assign to all students.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...values,
        dueDate: new Date(values.dueDate).toISOString(),
        submissionType,
        courseId: courseId || null,
        targetAllStudents: submissionType === 'INDIVIDUAL' ? true : targetAllStudents,
        targetGroupIds: submissionType === 'INDIVIDUAL' || targetAllStudents ? [] : selectedGroupIds,
      };

      if (isEdit) {
        await assignmentAPI.update(id, payload);
        toast.success('Assignment updated successfully.');
      } else {
        await assignmentAPI.create(payload);
        toast.success('Assignment published successfully.');
      }
      navigate('/admin/assignments');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save assignment.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/admin/assignments"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to assignments
      </Link>

      <div className="card p-6 sm:p-8">
        <h2 className="text-xl font-semibold text-slate-900">
          {isEdit ? 'Edit Assignment' : 'Create New Assignment'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {isEdit
            ? 'Update assignment details. Existing confirmed submissions remain preserved.'
            : 'Publish an assignment with a OneDrive submission folder link and target audience.'}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
          <FormInput
            label="Assignment title"
            placeholder="e.g. REST API Security & Auth Audit"
            error={errors.title?.message}
            required
            {...register('title')}
          />

          <FormInput
            label="Description & submission instructions"
            as="textarea"
            rows={5}
            placeholder="Provide clear deliverables, grading criteria, and file naming instructions..."
            error={errors.description?.message}
            required
            {...register('description')}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="input-field"
              >
                <option value="">Unassigned / General</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Submission Type</label>
              <select
                value={submissionType}
                onChange={(e) => setSubmissionType(e.target.value)}
                className="input-field"
              >
                <option value="GROUP">Group Assignment (leader confirms & acknowledges)</option>
                <option value="INDIVIDUAL">Individual Assignment (each student submits)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormInput
              label="Due date & time"
              type="datetime-local"
              icon={Calendar}
              error={errors.dueDate?.message}
              required
              {...register('dueDate')}
            />

            <FormInput
              label="OneDrive submission link"
              type="url"
              placeholder="https://onedrive.live.com/..."
              icon={LinkIcon}
              error={errors.oneDriveLink?.message}
              required
              {...register('oneDriveLink')}
            />
          </div>

          {/* Target Audience */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-sm font-medium text-slate-900">Assign to</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm">
                <input
                  type="radio"
                  checked={targetAllStudents}
                  onChange={() => {
                    setTargetAllStudents(true);
                    setTargetError('');
                  }}
                  className="text-brand-600 focus:ring-brand-500"
                />
                All students / groups
              </label>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm">
                <input
                  type="radio"
                  checked={!targetAllStudents}
                  onChange={() => setTargetAllStudents(false)}
                  className="text-brand-600 focus:ring-brand-500"
                />
                Selected groups only
              </label>
            </div>

            {!targetAllStudents && (
              <div className="mt-4">
                {groups.length === 0 ? (
                  <p className="text-xs text-amber-700">No student groups exist yet.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {groups.map((group) => {
                      const checked = selectedGroupIds.includes(group.id);
                      return (
                        <label
                          key={group.id}
                          className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                            checked
                              ? 'border-brand-400 bg-brand-50 text-navy-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGroup(group.id)}
                              className="rounded text-brand-600 focus:ring-brand-500"
                            />
                            <span className="truncate font-medium">{group.name}</span>
                          </div>
                          <span className="ml-2 shrink-0 text-xs text-slate-400">
                            {group._count?.members || 0} mem.
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
                {targetError && <p className="mt-2 text-xs font-medium text-red-600">{targetError}</p>}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link to="/admin/assignments" className="btn-secondary">
              Cancel
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isEdit ? 'Save Changes' : 'Publish Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
