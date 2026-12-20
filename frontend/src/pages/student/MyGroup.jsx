import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Users,
  UserPlus,
  Trash2,
  Search,
  Crown,
  Loader2,
  Calendar,
  Activity,
  Plus,
} from 'lucide-react';
import { groupAPI, studentAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../../components/common/StatusBadge';
import FormInput from '../../components/common/FormInput';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { DashboardSkeleton } from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import { formatDate, formatRelativeTime, getErrorMessage, getInitials } from '../../utils/formatters';

const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters.').max(80),
  description: z.string().trim().max(500, 'Description must be under 500 characters.').optional(),
});

export default function MyGroup() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [group, setGroup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [addingIdentifier, setAddingIdentifier] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createGroupSchema),
    defaultValues: { name: '', description: '' },
  });

  const loadGroup = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await groupAPI.getMyGroup();
      setGroup(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load your group details.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroup();
  }, [loadGroup]);

  // Debounced student search for group leader
  useEffect(() => {
    if (!group || group.myRole !== 'LEADER' || searchTerm.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await studentAPI.search(searchTerm.trim());
        setSearchResults(response.data.data || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, group]);

  const onCreateGroup = async (values) => {
    setCreating(true);
    try {
      const response = await groupAPI.create(values);
      setGroup({ ...response.data.data, myRole: 'LEADER' });
      reset();
      await refreshUser();
      toast.success('Group created! You are now the group leader.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create group.'));
    } finally {
      setCreating(false);
    }
  };

  const handleAddMember = async (identifier) => {
    if (!identifier?.trim() || !group) return;
    setAddingMember(true);
    try {
      await groupAPI.addMember(group.id, { identifier: identifier.trim() });
      toast.success('Member added to your group.');
      setAddingIdentifier('');
      setSearchTerm('');
      setSearchResults([]);
      await loadGroup();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add member to group.'));
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove || !group) return;
    setRemoving(true);
    try {
      await groupAPI.removeMember(group.id, memberToRemove.user.id);
      toast.success(`${memberToRemove.user.name} was removed from the group.`);
      setMemberToRemove(null);
      await loadGroup();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove member.'));
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadGroup} />;

  // Empty state: student has no group yet → show Create Group form
  if (!group) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="card p-7 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Create Your Academic Group</h2>
              <p className="mt-1 text-sm text-slate-500">
                As the creator, you will become the group leader and can add teammates by email or student ID. A student can belong to only one active group.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onCreateGroup)} className="mt-6 space-y-4">
            <FormInput
              label="Group name"
              placeholder="e.g. Delta Builders"
              error={errors.name?.message}
              required
              {...register('name')}
            />
            <FormInput
              label="Description"
              as="textarea"
              placeholder="Briefly describe your team's focus or course section (optional)"
              error={errors.description?.message}
              {...register('description')}
            />
            <button type="submit" disabled={creating} className="btn-primary w-full sm:w-auto">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Create Group & Become Leader
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <p className="font-medium text-slate-900">Joining an existing group?</p>
          <p className="mt-1">
            Share your registered email (<span className="font-mono text-xs text-slate-800">{user?.email}</span>) or student ID (<span className="font-mono text-xs text-slate-800">{user?.studentId}</span>) with your group leader so they can add you to their roster.
          </p>
        </div>
      </div>
    );
  }

  const isLeader = group.myRole === 'LEADER';

  return (
    <div className="space-y-6">
      {/* Group header card */}
      <div className="card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{group.name}</h2>
              <StatusBadge status={group.myRole} />
            </div>
            {group.description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{group.description}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" />
                {group.members.length} member{group.members.length === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Created {formatDate(group.createdAt)}
              </span>
            </div>
          </div>

          {!isLeader && (
            <div className="rounded-lg bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
              Only the group leader can add or remove members and confirm assignment submissions.
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Members roster */}
        <div className="space-y-6 lg:col-span-2">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Group Members ({group.members.length})
              </h3>
            </div>
            <ul className="divide-y divide-slate-100">
              {group.members.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                        member.role === 'LEADER' ? 'bg-navy-900' : 'bg-slate-500'
                      }`}
                    >
                      {getInitials(member.user.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {member.user.name}
                          {member.user.id === user?.id && (
                            <span className="ml-1.5 text-xs font-normal text-slate-400">(You)</span>
                          )}
                        </p>
                        <StatusBadge status={member.role} size="xs" />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {member.user.email} · {member.user.studentId}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden text-xs text-slate-400 sm:inline">
                      Joined {formatDate(member.joinedAt)}
                    </span>
                    {isLeader && member.role !== 'LEADER' && (
                      <button
                        type="button"
                        onClick={() => setMemberToRemove(member)}
                        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        title={`Remove ${member.user.name}`}
                        aria-label={`Remove ${member.user.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Add Member panel (Leader only) */}
          {isLeader && (
            <div className="card p-5">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-brand-600" />
                <h3 className="text-sm font-semibold text-slate-900">Add a Group Member</h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Search students by name, email, or student ID — or enter an exact email/ID directly.
              </p>

              {/* Direct add by email or student ID */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddMember(addingIdentifier);
                }}
                className="mt-4 flex flex-col gap-2.5 sm:flex-row"
              >
                <div className="flex-1">
                  <input
                    type="text"
                    value={addingIdentifier}
                    onChange={(e) => {
                      setAddingIdentifier(e.target.value);
                      setSearchTerm(e.target.value);
                    }}
                    placeholder="Enter student email or ID (e.g. CS2024009)"
                    className="input-field"
                    aria-label="Student email or student ID"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingMember || !addingIdentifier.trim()}
                  className="btn-primary shrink-0"
                >
                  {addingMember ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Add Member
                </button>
              </form>

              {/* Live search suggestions */}
              {(searching || searchResults.length > 0) && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                  {searching ? (
                    <div className="flex items-center gap-2 px-3 py-2 text-xs text-slate-500">
                      <Search className="h-3.5 w-3.5 animate-pulse" />
                      Searching students...
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-200/70">
                      {searchResults.map((student) => (
                        <li key={student.id} className="flex items-center justify-between gap-3 px-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">{student.name}</p>
                            <p className="truncate text-xs text-slate-500">
                              {student.email} · {student.studentId}
                            </p>
                          </div>
                          {student.inGroup ? (
                            <span className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                              In {student.currentGroupName}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={addingMember}
                              onClick={() => handleAddMember(student.email)}
                              className="btn-accent shrink-0 px-3 py-1 text-xs"
                            >
                              Add
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="card h-fit p-5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-brand-600" />
            <h3 className="text-sm font-semibold text-slate-900">Group Activity</h3>
          </div>
          {!group.activityLogs || group.activityLogs.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No group activity recorded yet.</p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {group.activityLogs.map((log) => (
                <li key={log.id} className="flex items-start gap-2.5 text-xs">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <div className="min-w-0">
                    <p className="leading-snug text-slate-700">{log.description}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{formatRelativeTime(log.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
            <Crown className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>Each group has exactly one leader who confirms assignment submissions on behalf of the entire team.</p>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        title="Remove group member"
        message={
          memberToRemove
            ? `Are you sure you want to remove ${memberToRemove.user.name} (${memberToRemove.user.studentId}) from ${group.name}?`
            : ''
        }
        confirmLabel="Remove Member"
        variant="danger"
        loading={removing}
      />
    </div>
  );
}
