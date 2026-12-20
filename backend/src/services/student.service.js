const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, getAssignmentStatusForGroup } = require('../utils/helpers');

const listStudents = async (query) => {
  const { page, limit, skip } = parsePagination(query);
  const search = (query.search || '').trim();
  const groupFilter = query.groupStatus; // 'grouped' | 'ungrouped'

  const where = {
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
    ...(groupFilter === 'grouped' ? { groupMembership: { isNot: null } } : {}),
    ...(groupFilter === 'ungrouped' ? { groupMembership: { is: null } } : {}),
  };

  const [students, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        studentId: true,
        role: true,
        createdAt: true,
        groupMembership: {
          select: {
            role: true,
            joinedAt: true,
            group: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    students,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const searchAvailableStudents = async (query, currentUserId) => {
  const term = (query.q || query.search || '').trim();
  if (!term) {
    return [];
  }

  const students = await prisma.user.findMany({
    where: {
      role: 'STUDENT',
      id: { not: currentUserId },
      OR: [
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { studentId: { contains: term, mode: 'insensitive' } },
      ],
    },
    take: 15,
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      studentId: true,
      groupMembership: {
        select: {
          groupId: true,
          group: { select: { name: true } },
        },
      },
    },
  });

  return students.map((student) => ({
    id: student.id,
    name: student.name,
    email: student.email,
    studentId: student.studentId,
    inGroup: Boolean(student.groupMembership),
    currentGroupName: student.groupMembership?.group?.name || null,
  }));
};

const getStudentById = async (studentId, requester) => {
  if (requester.role !== 'ADMIN' && requester.id !== studentId) {
    throw new ApiError(403, 'You do not have permission to view this student profile.');
  }

  const student = await prisma.user.findFirst({
    where: { id: studentId, role: 'STUDENT' },
    select: {
      id: true,
      name: true,
      email: true,
      studentId: true,
      role: true,
      createdAt: true,
      groupMembership: {
        select: {
          role: true,
          joinedAt: true,
          group: {
            select: {
              id: true,
              name: true,
              description: true,
              members: {
                select: {
                  role: true,
                  user: {
                    select: { id: true, name: true, email: true, studentId: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  let assignments = [];
  const groupId = student.groupMembership?.group?.id;

  if (groupId) {
    const rawAssignments = await prisma.assignment.findMany({
      where: {
        targets: {
          some: {
            OR: [{ targetAllStudents: true }, { groupId }],
          },
        },
      },
      orderBy: { dueDate: 'asc' },
      include: {
        submissions: {
          where: { groupId },
          include: {
            confirmedBy: { select: { id: true, name: true, studentId: true } },
          },
        },
      },
    });

    assignments = rawAssignments.map((assignment) => {
      const submission = assignment.submissions[0] || null;
      return {
        id: assignment.id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        status: getAssignmentStatusForGroup(assignment, submission),
        submission: submission
          ? {
              id: submission.id,
              confirmedAt: submission.confirmedAt,
              confirmedBy: submission.confirmedBy,
            }
          : null,
      };
    });
  }

  return {
    ...student,
    assignments,
  };
};

const getStudentDashboard = async (userId) => {
  const membership = await prisma.groupMember.findUnique({
    where: { userId },
    include: {
      group: {
        include: {
          members: {
            orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
            include: {
              user: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  studentId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const groupId = membership?.groupId || null;

  // Assignments eligible for this student (all-students targets, plus group targets if in a group)
  const assignments = await prisma.assignment.findMany({
    where: {
      targets: {
        some: groupId
          ? {
              OR: [{ targetAllStudents: true }, { groupId }],
            }
          : { targetAllStudents: true },
      },
    },
    orderBy: { dueDate: 'asc' },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      targets: { select: { targetAllStudents: true, groupId: true } },
      submissions: groupId
        ? {
            where: { groupId },
            include: {
              confirmedBy: { select: { id: true, name: true, studentId: true } },
            },
          }
        : false,
    },
  });

  let completed = 0;
  let pending = 0;
  let overdue = 0;

  const formattedAssignments = assignments.map((a) => {
    const submission = groupId && Array.isArray(a.submissions) ? a.submissions[0] || null : null;
    const status = getAssignmentStatusForGroup(a, submission);
    if (status === 'SUBMITTED') completed += 1;
    else if (status === 'OVERDUE') overdue += 1;
    else pending += 1;

    return {
      id: a.id,
      title: a.title,
      dueDate: a.dueDate,
      oneDriveLink: a.oneDriveLink,
      professorName: a.createdBy.name,
      status,
      submission: submission
        ? {
            confirmedAt: submission.confirmedAt,
            confirmedBy: submission.confirmedBy,
          }
        : null,
    };
  });

  const total = assignments.length;
  const progressPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const upcomingDeadlines = formattedAssignments
    .filter((a) => a.status !== 'SUBMITTED')
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);

  const recentActivities = await prisma.activityLog.findMany({
    where: groupId
      ? {
          OR: [{ groupId }, { userId }],
        }
      : { userId },
    orderBy: { createdAt: 'desc' },
    take: 8,
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });

  return {
    stats: {
      totalAssignments: total,
      completedAssignments: completed,
      pendingAssignments: pending,
      overdueAssignments: overdue,
      progressPercentage,
    },
    currentGroup: membership
      ? {
          id: membership.group.id,
          name: membership.group.name,
          description: membership.group.description,
          memberRole: membership.role,
          memberCount: membership.group.members.length,
          members: membership.group.members,
        }
      : null,
    upcomingDeadlines,
    recentActivities,
  };
};

module.exports = {
  listStudents,
  searchAvailableStudents,
  getStudentById,
  getStudentDashboard,
};
