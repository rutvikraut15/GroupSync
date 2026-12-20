const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/helpers');

const confirmSubmission = async (assignmentId, user) => {
  // 1. Verify student belongs to a group
  const membership = await prisma.groupMember.findUnique({
    where: { userId: user.id },
    include: {
      group: {
        select: { id: true, name: true },
      },
    },
  });

  if (!membership) {
    throw new ApiError(400, 'You must create or join a group before confirming an assignment submission.');
  }

  // 2. Only the group LEADER can confirm submission for the group
  if (membership.role !== 'LEADER') {
    throw new ApiError(
      403,
      'Only the group leader can confirm assignment submission on behalf of your group.'
    );
  }

  // 3. Verify assignment exists and is targeted to this group
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { targets: true },
  });

  if (!assignment) {
    throw new ApiError(404, 'Assignment not found.');
  }

  const isEligible = assignment.targets.some(
    (t) => t.targetAllStudents || t.groupId === membership.groupId
  );

  if (!isEligible) {
    throw new ApiError(403, 'This assignment is not assigned to your group.');
  }

  // 4. Prevent duplicate submissions
  const existingSubmission = await prisma.submission.findUnique({
    where: {
      assignmentId_groupId: {
        assignmentId,
        groupId: membership.groupId,
      },
    },
  });

  if (existingSubmission) {
    throw new ApiError(409, 'This assignment has already been confirmed as submitted by your group.');
  }

  // 5. Persist submission atomically with activity log (unique DB constraint guards concurrent races)
  const submission = await prisma.$transaction(async (tx) => {
    const created = await tx.submission.create({
      data: {
        assignmentId,
        groupId: membership.groupId,
        confirmedById: user.id,
        status: 'SUBMITTED',
      },
      include: {
        assignment: { select: { id: true, title: true, dueDate: true, oneDriveLink: true } },
        group: { select: { id: true, name: true } },
        confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
      },
    });

    await tx.activityLog.create({
      data: {
        userId: user.id,
        groupId: membership.groupId,
        action: 'SUBMISSION_CONFIRMED',
        description: `${user.name} confirmed submission for "${assignment.title}" on behalf of ${membership.group.name}.`,
      },
    });

    return created;
  });

  return submission;
};

const listAllSubmissions = async (query) => {
  const { page, limit, skip } = parsePagination(query);

  const [submissions, total] = await Promise.all([
    prisma.submission.findMany({
      skip,
      take: limit,
      orderBy: { confirmedAt: 'desc' },
      include: {
        assignment: { select: { id: true, title: true, dueDate: true } },
        group: { select: { id: true, name: true } },
        confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
      },
    }),
    prisma.submission.count(),
  ]);

  return {
    submissions,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const getMyGroupSubmissions = async (userId) => {
  const membership = await prisma.groupMember.findUnique({
    where: { userId },
    select: { groupId: true, group: { select: { id: true, name: true } } },
  });

  if (!membership) {
    return { group: null, submissions: [] };
  }

  const submissions = await prisma.submission.findMany({
    where: { groupId: membership.groupId },
    orderBy: { confirmedAt: 'desc' },
    include: {
      assignment: {
        select: {
          id: true,
          title: true,
          description: true,
          dueDate: true,
          oneDriveLink: true,
          createdBy: { select: { id: true, name: true } },
        },
      },
      confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
      group: { select: { id: true, name: true } },
    },
  });

  return { group: membership.group, submissions };
};

const getSubmissionsByAssignment = async (assignmentId) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: { id: true, title: true, dueDate: true },
  });

  if (!assignment) {
    throw new ApiError(404, 'Assignment not found.');
  }

  const submissions = await prisma.submission.findMany({
    where: { assignmentId },
    orderBy: { confirmedAt: 'desc' },
    include: {
      group: {
        select: {
          id: true,
          name: true,
          _count: { select: { members: true } },
        },
      },
      confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
    },
  });

  return { assignment, submissions };
};

module.exports = {
  confirmSubmission,
  listAllSubmissions,
  getMyGroupSubmissions,
  getSubmissionsByAssignment,
};
