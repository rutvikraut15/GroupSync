const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, getAssignmentStatusForGroup } = require('../utils/helpers');

const buildTargetRows = (assignmentId, targetAllStudents, targetGroupIds = []) => {
  if (targetAllStudents) {
    return [{ assignmentId, groupId: null, targetAllStudents: true }];
  }
  const uniqueGroupIds = [...new Set(targetGroupIds)];
  return uniqueGroupIds.map((groupId) => ({
    assignmentId,
    groupId,
    targetAllStudents: false,
  }));
};

const verifyGroupsExist = async (groupIds) => {
  if (!groupIds || groupIds.length === 0) return;
  const uniqueIds = [...new Set(groupIds)];
  const count = await prisma.group.count({ where: { id: { in: uniqueIds } } });
  if (count !== uniqueIds.length) {
    throw new ApiError(400, 'One or more selected groups do not exist.');
  }
};

const createAssignment = async (payload, adminUser) => {
  const {
    title,
    description,
    dueDate,
    oneDriveLink,
    submissionType = 'GROUP',
    courseId = null,
    targetAllStudents,
    targetGroupIds,
  } = payload;

  if (courseId) {
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new ApiError(404, 'Selected course does not exist.');
    if (course.professorId !== adminUser.id) {
      throw new ApiError(403, 'You can only create assignments for your own courses.');
    }
  }

  if (submissionType === 'GROUP' && !targetAllStudents) {
    await verifyGroupsExist(targetGroupIds);
  }

  const assignment = await prisma.$transaction(async (tx) => {
    const created = await tx.assignment.create({
      data: {
        title,
        description,
        dueDate: new Date(dueDate),
        oneDriveLink,
        submissionType,
        courseId: courseId || null,
        createdById: adminUser.id,
      },
    });

    await tx.assignmentTarget.createMany({
      data: buildTargetRows(created.id, submissionType === 'INDIVIDUAL' ? true : targetAllStudents, targetGroupIds),
    });

    await tx.activityLog.create({
      data: {
        userId: adminUser.id,
        groupId: null,
        action: 'ASSIGNMENT_CREATED',
        description: `${adminUser.name} published ${submissionType.toLowerCase()} assignment "${title}" (${
          submissionType === 'INDIVIDUAL' || targetAllStudents
            ? 'all students'
            : `${new Set(targetGroupIds).size} selected group(s)`
        }).`,
      },
    });

    return tx.assignment.findUnique({
      where: { id: created.id },
      include: {
        course: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        targets: {
          include: {
            group: { select: { id: true, name: true } },
          },
        },
        _count: { select: { submissions: true } },
      },
    });
  });

  return assignment;
};

const listAssignments = async (query, user) => {
  const { page, limit, skip } = parsePagination(query);
  const search = (query.search || '').trim();
  const statusFilter = (query.status || '').toUpperCase(); // ALL | PENDING | SUBMITTED | OVERDUE
  const sort = query.sort || 'dueDate_asc';

  let orderBy = { dueDate: 'asc' };
  if (sort === 'dueDate_desc') orderBy = { dueDate: 'desc' };
  else if (sort === 'newest') orderBy = { createdAt: 'desc' };
  else if (sort === 'title_asc') orderBy = { title: 'asc' };

  const searchWhere = search
    ? {
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};

  if (user.role === 'ADMIN') {
    const [assignments, total, totalGroups] = await Promise.all([
      prisma.assignment.findMany({
        where: searchWhere,
        skip,
        take: limit,
        orderBy,
        include: {
          course: { select: { id: true, name: true, code: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          targets: {
            include: { group: { select: { id: true, name: true } } },
          },
          _count: { select: { submissions: true } },
        },
      }),
      prisma.assignment.count({ where: searchWhere }),
      prisma.group.count(),
    ]);

    const enriched = assignments.map((assignment) => {
      const targetAll = assignment.targets.some((t) => t.targetAllStudents);
      const targetedGroupCount = targetAll ? totalGroups : assignment.targets.filter((t) => t.groupId).length;
      const submittedCount = assignment._count.submissions;
      const completionRate = targetedGroupCount > 0 ? Math.round((submittedCount / targetedGroupCount) * 100) : 0;

      return {
        ...assignment,
        targetAllStudents: targetAll,
        targetedGroupCount,
        submittedCount,
        pendingCount: Math.max(0, targetedGroupCount - submittedCount),
        completionRate,
        isOverdue: new Date(assignment.dueDate).getTime() < Date.now(),
      };
    });

    return {
      assignments: enriched,
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  // Student view: filter assignments targeted to all students OR the student's current group
  const groupId = user.groupMembership?.groupId || null;

  const where = {
    ...searchWhere,
    OR: [
      { submissionType: 'INDIVIDUAL' },
      {
        targets: {
          some: groupId
            ? {
                OR: [{ targetAllStudents: true }, { groupId }],
              }
            : { targetAllStudents: true },
        },
      },
    ],
  };

  const assignments = await prisma.assignment.findMany({
    where,
    orderBy,
    include: {
      course: { select: { id: true, name: true, code: true } },
      createdBy: { select: { id: true, name: true, email: true } },
      targets: {
        include: { group: { select: { id: true, name: true } } },
      },
      submissions: {
        where: {
          OR: [
            { studentId: user.id },
            ...(groupId ? [{ groupId }] : []),
          ],
        },
        include: {
          confirmedBy: { select: { id: true, name: true, studentId: true } },
          acknowledgedBy: { select: { id: true, name: true, studentId: true } },
        },
      },
    },
  });

  const formatted = assignments.map((assignment) => {
    const isIndividual = assignment.submissionType === 'INDIVIDUAL';
    const submission = isIndividual
      ? assignment.submissions.find((s) => s.studentId === user.id) || null
      : groupId
      ? assignment.submissions.find((s) => s.groupId === groupId) || null
      : null;
    const status = getAssignmentStatusForGroup(assignment, submission);
    const targetAll = assignment.targets.some((t) => t.targetAllStudents);
    const isLeader = user.groupMembership?.role === 'LEADER';

    return {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      oneDriveLink: assignment.oneDriveLink,
      submissionType: assignment.submissionType,
      course: assignment.course,
      createdAt: assignment.createdAt,
      updatedAt: assignment.updatedAt,
      createdBy: assignment.createdBy,
      targetAllStudents: targetAll,
      status,
      submission: submission
        ? {
            id: submission.id,
            confirmedAt: submission.confirmedAt,
            status: submission.status,
            confirmedBy: submission.confirmedBy,
            acknowledgedAt: submission.acknowledgedAt,
            acknowledgedBy: submission.acknowledgedBy,
            submissionContent: submission.submissionContent,
          }
        : null,
      canConfirmSubmission: Boolean(
        !submission && (isIndividual || (groupId && isLeader))
      ),
      canAcknowledge: Boolean(
        submission &&
          submission.status !== 'ACKNOWLEDGED' &&
          !submission.acknowledgedAt &&
          (isIndividual || (groupId && isLeader))
      ),
    };
  });

  const filtered =
    statusFilter && ['PENDING', 'SUBMITTED', 'ACKNOWLEDGED', 'OVERDUE'].includes(statusFilter)
      ? formatted.filter((a) => a.status === statusFilter)
      : formatted;

  const paginated = filtered.slice(skip, skip + limit);

  return {
    assignments: paginated,
    meta: buildPaginationMeta(filtered.length, page, limit),
  };
};

const getAssignmentById = async (assignmentId, user) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      course: {
        select: {
          id: true,
          name: true,
          code: true,
          professor: { select: { id: true, name: true, email: true } },
        },
      },
      createdBy: { select: { id: true, name: true, email: true } },
      targets: {
        include: { group: { select: { id: true, name: true } } },
      },
      submissions: {
        include: {
          group: { select: { id: true, name: true } },
          student: { select: { id: true, name: true, email: true, studentId: true } },
          confirmedBy: { select: { id: true, name: true, studentId: true } },
          acknowledgedBy: { select: { id: true, name: true, studentId: true } },
        },
      },
    },
  });

  if (!assignment) {
    throw new ApiError(404, 'Assignment not found.');
  }

  const targetAll = assignment.targets.some((t) => t.targetAllStudents);
  const isIndividual = assignment.submissionType === 'INDIVIDUAL';

  if (user.role === 'ADMIN') {
    const [allGroupsCount, enrolledCount] = await Promise.all([
      prisma.group.count(),
      assignment.courseId
        ? prisma.courseEnrollment.count({ where: { courseId: assignment.courseId } })
        : prisma.user.count({ where: { role: 'STUDENT' } }),
    ]);
    const targetedGroupCount = isIndividual
      ? enrolledCount
      : targetAll
      ? allGroupsCount
      : assignment.targets.filter((t) => t.groupId).length;
    const acknowledgedCount = assignment.submissions.filter(
      (s) => s.status === 'ACKNOWLEDGED' || Boolean(s.acknowledgedAt)
    ).length;

    return {
      ...assignment,
      targetAllStudents: targetAll,
      targetedGroupCount,
      submittedCount: assignment.submissions.length,
      acknowledgedCount,
      completionRate: targetedGroupCount > 0 ? Math.round((assignment.submissions.length / targetedGroupCount) * 100) : 0,
      acknowledgmentRate:
        assignment.submissions.length > 0
          ? Math.round((acknowledgedCount / assignment.submissions.length) * 100)
          : 0,
    };
  }

  // Student access verification
  const groupId = user.groupMembership?.groupId || null;
  const isTargetedToStudent =
    isIndividual || targetAll || (groupId && assignment.targets.some((t) => t.groupId === groupId));

  if (!isTargetedToStudent) {
    throw new ApiError(403, 'This assignment is not assigned to your group.');
  }

  const relevantSubmission = isIndividual
    ? assignment.submissions.find((s) => s.studentId === user.id) || null
    : groupId
    ? assignment.submissions.find((s) => s.groupId === groupId) || null
    : null;

  const status = getAssignmentStatusForGroup(assignment, relevantSubmission);
  const isLeader = user.groupMembership?.role === 'LEADER';

  let groupDetails = null;
  if (!isIndividual && groupId) {
    groupDetails = await prisma.group.findUnique({
      where: { id: groupId },
      select: {
        id: true,
        name: true,
        description: true,
        members: {
          orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true, email: true, studentId: true } },
          },
        },
      },
    });
  }

  return {
    id: assignment.id,
    title: assignment.title,
    description: assignment.description,
    dueDate: assignment.dueDate,
    oneDriveLink: assignment.oneDriveLink,
    submissionType: assignment.submissionType,
    course: assignment.course,
    createdAt: assignment.createdAt,
    updatedAt: assignment.updatedAt,
    createdBy: assignment.createdBy,
    targetAllStudents: targetAll,
    status,
    submission: relevantSubmission
      ? {
          id: relevantSubmission.id,
          confirmedAt: relevantSubmission.confirmedAt,
          status: relevantSubmission.status,
          submissionContent: relevantSubmission.submissionContent,
          confirmedBy: relevantSubmission.confirmedBy,
          acknowledgedAt: relevantSubmission.acknowledgedAt,
          acknowledgedBy: relevantSubmission.acknowledgedBy,
        }
      : null,
    group: groupDetails,
    myGroupRole: user.groupMembership?.role || null,
    hasGroup: Boolean(groupId),
    canConfirmSubmission: Boolean(
      !relevantSubmission && (isIndividual || (groupId && isLeader))
    ),
    canAcknowledge: Boolean(
      relevantSubmission &&
        relevantSubmission.status !== 'ACKNOWLEDGED' &&
        !relevantSubmission.acknowledgedAt &&
        (isIndividual || (groupId && isLeader))
    ),
  };
};

const updateAssignment = async (assignmentId, payload, adminUser) => {
  const existing = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { targets: true },
  });

  if (!existing) {
    throw new ApiError(404, 'Assignment not found.');
  }

  if (payload.targetAllStudents === false) {
    if (!payload.targetGroupIds || payload.targetGroupIds.length === 0) {
      throw new ApiError(400, 'Select at least one group when not assigning to all students.');
    }
    await verifyGroupsExist(payload.targetGroupIds);
  }

  // Note: Existing submissions are preserved when editing an assignment's title, description, due date, or link.
  const updated = await prisma.$transaction(async (tx) => {
    await tx.assignment.update({
      where: { id: assignmentId },
      data: {
        ...(payload.title !== undefined ? { title: payload.title } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.dueDate !== undefined ? { dueDate: new Date(payload.dueDate) } : {}),
        ...(payload.oneDriveLink !== undefined ? { oneDriveLink: payload.oneDriveLink } : {}),
        ...(payload.submissionType !== undefined ? { submissionType: payload.submissionType } : {}),
        ...(payload.courseId !== undefined ? { courseId: payload.courseId || null } : {}),
      },
    });

    if (payload.targetAllStudents !== undefined || payload.targetGroupIds !== undefined) {
      const targetAll =
        payload.targetAllStudents !== undefined
          ? payload.targetAllStudents
          : existing.targets.some((t) => t.targetAllStudents);
      const groupIds =
        payload.targetGroupIds !== undefined
          ? payload.targetGroupIds
          : existing.targets.filter((t) => t.groupId).map((t) => t.groupId);

      await tx.assignmentTarget.deleteMany({ where: { assignmentId } });
      await tx.assignmentTarget.createMany({
        data: buildTargetRows(assignmentId, targetAll, groupIds),
      });
    }

    await tx.activityLog.create({
      data: {
        userId: adminUser.id,
        groupId: null,
        action: 'ASSIGNMENT_UPDATED',
        description: `${adminUser.name} updated assignment "${payload.title || existing.title}".`,
      },
    });

    return tx.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        course: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        targets: {
          include: { group: { select: { id: true, name: true } } },
        },
        _count: { select: { submissions: true } },
      },
    });
  });

  return updated;
};

const deleteAssignment = async (assignmentId, adminUser) => {
  const existing = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, title: true, _count: { select: { submissions: true } } },
  });

  if (!existing) {
    throw new ApiError(404, 'Assignment not found.');
  }

  // Cascade deletes associated AssignmentTarget and Submission records cleanly inside a transaction.
  await prisma.$transaction(async (tx) => {
    await tx.assignment.delete({ where: { id: assignmentId } });
    await tx.activityLog.create({
      data: {
        userId: adminUser.id,
        groupId: null,
        action: 'ASSIGNMENT_DELETED',
        description: `${adminUser.name} deleted assignment "${existing.title}" (${existing._count.submissions} submission record(s) removed).`,
      },
    });
  });

  return { deletedId: assignmentId, removedSubmissions: existing._count.submissions };
};

module.exports = {
  createAssignment,
  listAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
};
