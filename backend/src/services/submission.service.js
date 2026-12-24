const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/helpers');

const submissionInclude = {
  assignment: {
    select: {
      id: true,
      title: true,
      dueDate: true,
      oneDriveLink: true,
      submissionType: true,
      course: { select: { id: true, name: true, code: true } },
    },
  },
  group: { select: { id: true, name: true } },
  student: { select: { id: true, name: true, email: true, studentId: true } },
  confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
  acknowledgedBy: { select: { id: true, name: true, email: true, studentId: true } },
};

const createOrConfirmSubmission = async (assignmentId, user, submissionContent = null) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { targets: true, course: { select: { id: true, name: true, code: true } } },
  });

  if (!assignment) {
    throw new ApiError(404, 'Assignment not found.');
  }

  // Verify enrollment if assignment belongs to a course
  if (assignment.courseId) {
    const enrollment = await prisma.courseEnrollment.findUnique({
      where: { courseId_studentId: { courseId: assignment.courseId, studentId: user.id } },
    });
    if (!enrollment) {
      throw new ApiError(403, 'You must be enrolled in this course to submit its assignments.');
    }
  }

  // INDIVIDUAL assignment submission
  if (assignment.submissionType === 'INDIVIDUAL') {
    const existing = await prisma.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId: user.id } },
    });
    if (existing) {
      throw new ApiError(409, 'You have already submitted this individual assignment.');
    }

    return prisma.$transaction(async (tx) => {
      const created = await tx.submission.create({
        data: {
          assignmentId,
          studentId: user.id,
          groupId: null,
          confirmedById: user.id,
          submissionContent: submissionContent || null,
          status: 'SUBMITTED',
        },
        include: submissionInclude,
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          groupId: null,
          action: 'SUBMISSION_CONFIRMED',
          description: `${user.name} submitted individual assignment "${assignment.title}".`,
        },
      });

      return created;
    });
  }

  // GROUP assignment submission (existing strict leader-only logic preserved!)
  const membership = await prisma.groupMember.findUnique({
    where: { userId: user.id },
    include: { group: { select: { id: true, name: true } } },
  });

  if (!membership) {
    throw new ApiError(400, 'You must create or join a group before confirming an assignment submission.');
  }

  if (membership.role !== 'LEADER') {
    throw new ApiError(
      403,
      'Only the group leader can confirm assignment submission on behalf of your group.'
    );
  }

  const isEligible = assignment.targets.some(
    (t) => t.targetAllStudents || t.groupId === membership.groupId
  );

  if (!isEligible) {
    throw new ApiError(403, 'This assignment is not assigned to your group.');
  }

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

  return prisma.$transaction(async (tx) => {
    const created = await tx.submission.create({
      data: {
        assignmentId,
        groupId: membership.groupId,
        studentId: null,
        confirmedById: user.id,
        submissionContent: submissionContent || null,
        status: 'SUBMITTED',
      },
      include: submissionInclude,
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
};

const confirmSubmission = (assignmentId, user, submissionContent = null) =>
  createOrConfirmSubmission(assignmentId, user, submissionContent);

const getSubmissionById = async (submissionId, requester) => {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: submissionInclude,
  });

  if (!submission) {
    throw new ApiError(404, 'Submission not found.');
  }

  if (requester.role === 'ADMIN') return submission;

  if (submission.studentId === requester.id) return submission;

  if (submission.groupId) {
    const membership = await prisma.groupMember.findUnique({
      where: { userId: requester.id },
      select: { groupId: true },
    });
    if (membership && membership.groupId === submission.groupId) {
      return submission;
    }
  }

  throw new ApiError(403, 'You do not have permission to view this submission.');
};

const acknowledgeSubmission = async (submissionId, user) => {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      assignment: { select: { id: true, title: true, submissionType: true } },
      group: { select: { id: true, name: true } },
    },
  });

  if (!submission) {
    throw new ApiError(404, 'Submission not found.');
  }

  if (submission.status === 'ACKNOWLEDGED' || submission.acknowledgedAt) {
    throw new ApiError(409, 'This submission has already been acknowledged.');
  }

  // GROUP acknowledgment critical business rule
  if (submission.assignment.submissionType === 'GROUP' || submission.groupId) {
    const membership = await prisma.groupMember.findUnique({
      where: { userId: user.id },
      select: { groupId: true, role: true },
    });

    if (!membership || membership.groupId !== submission.groupId) {
      throw new ApiError(403, 'This submission does not belong to your group.');
    }

    if (membership.role !== 'LEADER') {
      throw new ApiError(
        403,
        'Only the group leader can acknowledge this group submission. Once acknowledged, all group members will see the updated status.'
      );
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.submission.update({
        where: { id: submissionId },
        data: {
          status: 'ACKNOWLEDGED',
          acknowledgedAt: new Date(),
          acknowledgedById: user.id,
        },
        include: submissionInclude,
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          groupId: submission.groupId,
          action: 'SUBMISSION_ACKNOWLEDGED',
          description: `${user.name} acknowledged group submission for "${submission.assignment.title}" on behalf of ${submission.group?.name || 'group'}.`,
        },
      });

      return updated;
    });
  }

  // INDIVIDUAL acknowledgment rule
  if (submission.studentId !== user.id) {
    throw new ApiError(403, 'You can only acknowledge your own individual submission.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.submission.update({
      where: { id: submissionId },
      data: {
        status: 'ACKNOWLEDGED',
        acknowledgedAt: new Date(),
        acknowledgedById: user.id,
      },
      include: submissionInclude,
    });

    await tx.activityLog.create({
      data: {
        userId: user.id,
        groupId: null,
        action: 'SUBMISSION_ACKNOWLEDGED',
        description: `${user.name} acknowledged their individual submission for "${submission.assignment.title}".`,
      },
    });

    return updated;
  });
};

const listAllSubmissions = async (query) => {
  const { page, limit, skip } = parsePagination(query);

  const [submissions, total] = await Promise.all([
    prisma.submission.findMany({
      skip,
      take: limit,
      orderBy: { confirmedAt: 'desc' },
      include: submissionInclude,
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

  const where = membership
    ? { OR: [{ groupId: membership.groupId }, { studentId: userId }] }
    : { studentId: userId };

  const submissions = await prisma.submission.findMany({
    where,
    orderBy: { confirmedAt: 'desc' },
    include: {
      assignment: {
        select: {
          id: true,
          title: true,
          description: true,
          dueDate: true,
          oneDriveLink: true,
          submissionType: true,
          course: { select: { id: true, name: true, code: true } },
          createdBy: { select: { id: true, name: true } },
        },
      },
      confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
      acknowledgedBy: { select: { id: true, name: true, email: true, studentId: true } },
      student: { select: { id: true, name: true, email: true, studentId: true } },
      group: { select: { id: true, name: true } },
    },
  });

  return { group: membership?.group || null, submissions };
};

const getSubmissionsByAssignment = async (assignmentId) => {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: {
      id: true,
      title: true,
      dueDate: true,
      submissionType: true,
      course: { select: { id: true, name: true, code: true } },
    },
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
      student: { select: { id: true, name: true, email: true, studentId: true } },
      confirmedBy: { select: { id: true, name: true, email: true, studentId: true } },
      acknowledgedBy: { select: { id: true, name: true, email: true, studentId: true } },
    },
  });

  return { assignment, submissions };
};

module.exports = {
  createOrConfirmSubmission,
  confirmSubmission,
  getSubmissionById,
  acknowledgeSubmission,
  listAllSubmissions,
  getMyGroupSubmissions,
  getSubmissionsByAssignment,
};
