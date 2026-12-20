const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getAssignmentStatusForGroup } = require('../utils/helpers');

const computeEligibleGroups = (assignment, allGroups) => {
  const targetAll = assignment.targets.some((t) => t.targetAllStudents);
  if (targetAll) return allGroups;
  const allowedIds = new Set(assignment.targets.filter((t) => t.groupId).map((t) => t.groupId));
  return allGroups.filter((g) => allowedIds.has(g.id));
};

const getAdminDashboard = async () => {
  const [totalStudents, groups, assignments, submissions, recentActivities] = await Promise.all([
    prisma.user.count({ where: { role: 'STUDENT' } }),
    prisma.group.findMany({
      include: {
        members: {
          include: { user: { select: { id: true, name: true, email: true, studentId: true } } },
        },
      },
    }),
    prisma.assignment.findMany({
      include: {
        targets: true,
        submissions: true,
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.submission.count(),
    prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        user: { select: { id: true, name: true, role: true } },
        group: { select: { id: true, name: true } },
      },
    }),
  ]);

  let totalExpectedSubmissions = 0;
  let completedSubmissions = 0;
  let pendingSubmissions = 0;
  let overdueSubmissions = 0;

  const now = Date.now();
  assignments.forEach((assignment) => {
    const eligibleGroups = computeEligibleGroups(assignment, groups);
    const submittedGroupIds = new Set(assignment.submissions.map((s) => s.groupId));
    const isPastDue = new Date(assignment.dueDate).getTime() < now;

    eligibleGroups.forEach((group) => {
      totalExpectedSubmissions += 1;
      if (submittedGroupIds.has(group.id)) {
        completedSubmissions += 1;
      } else if (isPastDue) {
        overdueSubmissions += 1;
      } else {
        pendingSubmissions += 1;
      }
    });
  });

  const completionRate =
    totalExpectedSubmissions > 0
      ? Math.round((completedSubmissions / totalExpectedSubmissions) * 100)
      : 0;

  return {
    stats: {
      totalStudents,
      totalGroups: groups.length,
      totalAssignments: assignments.length,
      completedSubmissions,
      pendingSubmissions,
      overdueSubmissions,
      totalRecordedSubmissions: submissions,
      completionRate,
    },
    recentActivities,
  };
};

const getAdminAnalytics = async () => {
  const [groups, assignments] = await Promise.all([
    prisma.group.findMany({
      orderBy: { name: 'asc' },
      include: {
        members: { select: { role: true, userId: true } },
      },
    }),
    prisma.assignment.findMany({
      orderBy: { dueDate: 'asc' },
      include: {
        targets: true,
        submissions: true,
      },
    }),
  ]);

  const now = Date.now();
  let totalCompleted = 0;
  let totalPending = 0;
  let totalOverdue = 0;

  const assignmentCompletion = assignments.map((assignment) => {
    const eligibleGroups = computeEligibleGroups(assignment, groups);
    const submittedGroupIds = new Set(assignment.submissions.map((s) => s.groupId));
    const isPastDue = new Date(assignment.dueDate).getTime() < now;

    let completed = 0;
    let pending = 0;
    let overdue = 0;

    eligibleGroups.forEach((g) => {
      if (submittedGroupIds.has(g.id)) completed += 1;
      else if (isPastDue) overdue += 1;
      else pending += 1;
    });

    totalCompleted += completed;
    totalPending += pending;
    totalOverdue += overdue;

    const total = eligibleGroups.length;
    return {
      id: assignment.id,
      title: assignment.title.length > 26 ? `${assignment.title.slice(0, 26)}…` : assignment.title,
      fullTitle: assignment.title,
      dueDate: assignment.dueDate,
      completed,
      pending,
      overdue,
      totalEligible: total,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  });

  const groupPerformance = groups.map((group) => {
    let assigned = 0;
    let completed = 0;
    let overdue = 0;

    assignments.forEach((assignment) => {
      const targetAll = assignment.targets.some((t) => t.targetAllStudents);
      const isTargeted = targetAll || assignment.targets.some((t) => t.groupId === group.id);
      if (!isTargeted) return;

      assigned += 1;
      const submitted = assignment.submissions.some((s) => s.groupId === group.id);
      if (submitted) {
        completed += 1;
      } else if (new Date(assignment.dueDate).getTime() < now) {
        overdue += 1;
      }
    });

    const pending = Math.max(0, assigned - completed - overdue);
    return {
      id: group.id,
      name: group.name,
      memberCount: group.members.length,
      assigned,
      completed,
      pending,
      overdue,
      completionRate: assigned > 0 ? Math.round((completed / assigned) * 100) : 0,
    };
  });

  const statusDistribution = [
    { name: 'Submitted', value: totalCompleted, color: '#10b981' },
    { name: 'Pending', value: totalPending, color: '#3b82f6' },
    { name: 'Overdue', value: totalOverdue, color: '#ef4444' },
  ];

  return {
    assignmentCompletion,
    groupPerformance,
    statusDistribution,
    summary: {
      totalCompleted,
      totalPending,
      totalOverdue,
      overallCompletionRate:
        totalCompleted + totalPending + totalOverdue > 0
          ? Math.round((totalCompleted / (totalCompleted + totalPending + totalOverdue)) * 100)
          : 0,
    },
  };
};

const getAssignmentProgress = async (assignmentId) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      targets: {
        include: { group: { select: { id: true, name: true } } },
      },
      submissions: {
        include: {
          confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
        },
      },
    },
  });

  if (!assignment) {
    throw new ApiError(404, 'Assignment not found.');
  }

  const allGroups = await prisma.group.findMany({
    orderBy: { name: 'asc' },
    include: {
      members: {
        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        include: {
          user: { select: { id: true, name: true, email: true, studentId: true } },
        },
      },
    },
  });

  const eligibleGroups = computeEligibleGroups(assignment, allGroups);
  const submissionMap = new Map(assignment.submissions.map((s) => [s.groupId, s]));

  let submittedCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  const groupStatuses = eligibleGroups.map((group) => {
    const submission = submissionMap.get(group.id) || null;
    const status = getAssignmentStatusForGroup(assignment, submission);
    if (status === 'SUBMITTED') submittedCount += 1;
    else if (status === 'OVERDUE') overdueCount += 1;
    else pendingCount += 1;

    const leader = group.members.find((m) => m.role === 'LEADER')?.user || null;

    return {
      groupId: group.id,
      groupName: group.name,
      leader,
      memberCount: group.members.length,
      members: group.members.map((m) => ({
        role: m.role,
        ...m.user,
      })),
      status,
      submission: submission
        ? {
            id: submission.id,
            confirmedAt: submission.confirmedAt,
            confirmedBy: submission.confirmedBy,
          }
        : null,
    };
  });

  const totalEligible = eligibleGroups.length;
  return {
    assignment: {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      oneDriveLink: assignment.oneDriveLink,
      createdBy: assignment.createdBy,
      targetAllStudents: assignment.targets.some((t) => t.targetAllStudents),
    },
    stats: {
      totalEligibleGroups: totalEligible,
      submittedCount,
      pendingCount,
      overdueCount,
      completionRate: totalEligible > 0 ? Math.round((submittedCount / totalEligible) * 100) : 0,
    },
    groupStatuses,
  };
};

const getAdminGroupsOverview = async () => {
  const [groups, assignments] = await Promise.all([
    prisma.group.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true, email: true, studentId: true } },
        members: {
          orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
          include: {
            user: { select: { id: true, name: true, email: true, studentId: true } },
          },
        },
        submissions: {
          orderBy: { confirmedAt: 'desc' },
          include: {
            assignment: { select: { id: true, title: true, dueDate: true } },
            confirmedBy: { select: { id: true, name: true, studentId: true } },
          },
        },
      },
    }),
    prisma.assignment.findMany({
      include: { targets: true },
    }),
  ]);

  const now = Date.now();
  return groups.map((group) => {
    const eligibleAssignments = assignments.filter(
      (a) => a.targets.some((t) => t.targetAllStudents) || a.targets.some((t) => t.groupId === group.id)
    );
    const submittedIds = new Set(group.submissions.map((s) => s.assignmentId));

    let completed = 0;
    let overdue = 0;
    let pending = 0;

    eligibleAssignments.forEach((a) => {
      if (submittedIds.has(a.id)) completed += 1;
      else if (new Date(a.dueDate).getTime() < now) overdue += 1;
      else pending += 1;
    });

    const leader = group.members.find((m) => m.role === 'LEADER')?.user || null;

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      createdAt: group.createdAt,
      leader,
      memberCount: group.members.length,
      members: group.members,
      assignedCount: eligibleAssignments.length,
      completedCount: completed,
      pendingCount: pending,
      overdueCount: overdue,
      completionRate:
        eligibleAssignments.length > 0
          ? Math.round((completed / eligibleAssignments.length) * 100)
          : 0,
      submissions: group.submissions,
    };
  });
};

const getAdminStudentsOverview = async (query = {}) => {
  const search = (query.search || '').trim();
  const [students, assignments] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: 'STUDENT',
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { studentId: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        studentId: true,
        createdAt: true,
        groupMembership: {
          select: {
            role: true,
            joinedAt: true,
            group: {
              select: {
                id: true,
                name: true,
                submissions: {
                  select: { assignmentId: true, confirmedAt: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.assignment.findMany({
      include: { targets: true },
    }),
  ]);

  const now = Date.now();
  return students.map((student) => {
    const group = student.groupMembership?.group || null;
    const submittedIds = new Set(group ? group.submissions.map((s) => s.assignmentId) : []);

    const eligible = assignments.filter(
      (a) =>
        a.targets.some((t) => t.targetAllStudents) ||
        (group && a.targets.some((t) => t.groupId === group.id))
    );

    let completed = 0;
    let overdue = 0;
    let pending = 0;

    eligible.forEach((a) => {
      if (submittedIds.has(a.id)) completed += 1;
      else if (new Date(a.dueDate).getTime() < now) overdue += 1;
      else pending += 1;
    });

    return {
      id: student.id,
      name: student.name,
      email: student.email,
      studentId: student.studentId,
      createdAt: student.createdAt,
      group: group
        ? {
            id: group.id,
            name: group.name,
            role: student.groupMembership.role,
          }
        : null,
      stats: {
        assigned: eligible.length,
        completed,
        pending,
        overdue,
      },
    };
  });
};

module.exports = {
  getAdminDashboard,
  getAdminAnalytics,
  getAssignmentProgress,
  getAdminGroupsOverview,
  getAdminStudentsOverview,
};
