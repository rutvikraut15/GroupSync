const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { getAssignmentStatusForGroup } = require('../utils/helpers');

const getCoursesForUser = async (user) => {
  if (user.role === 'ADMIN') {
    const courses = await prisma.course.findMany({
      where: { professorId: user.id },
      orderBy: { code: 'asc' },
      include: {
        professor: { select: { id: true, name: true, email: true } },
        _count: { select: { enrollments: true, assignments: true } },
      },
    });

    return courses.map((course) => ({
      id: course.id,
      name: course.name,
      code: course.code,
      description: course.description,
      professor: course.professor,
      enrolledStudentsCount: course._count.enrollments,
      assignmentCount: course._count.assignments,
      createdAt: course.createdAt,
    }));
  }

  // Student sees enrolled courses
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { studentId: user.id },
    orderBy: { course: { code: 'asc' } },
    include: {
      course: {
        include: {
          professor: { select: { id: true, name: true, email: true } },
          _count: { select: { enrollments: true, assignments: true } },
        },
      },
    },
  });

  return enrollments.map((enrollment) => ({
    id: enrollment.course.id,
    name: enrollment.course.name,
    code: enrollment.course.code,
    description: enrollment.course.description,
    professor: enrollment.course.professor,
    enrolledAt: enrollment.enrolledAt,
    enrolledStudentsCount: enrollment.course._count.enrollments,
    assignmentCount: enrollment.course._count.assignments,
  }));
};

const getCourseById = async (courseId, user) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      professor: { select: { id: true, name: true, email: true } },
      enrollments: {
        include: {
          student: { select: { id: true, name: true, email: true, studentId: true } },
        },
        orderBy: { student: { name: 'asc' } },
      },
      _count: { select: { enrollments: true, assignments: true } },
    },
  });

  if (!course) {
    throw new ApiError(404, 'Course not found.');
  }

  if (user.role === 'ADMIN' && course.professorId !== user.id) {
    throw new ApiError(403, 'You do not have access to this course.');
  }

  if (user.role === 'STUDENT') {
    const isEnrolled = course.enrollments.some((e) => e.studentId === user.id);
    if (!isEnrolled) {
      throw new ApiError(403, 'You are not enrolled in this course.');
    }
  }

  return {
    id: course.id,
    name: course.name,
    code: course.code,
    description: course.description,
    professor: course.professor,
    enrolledStudentsCount: course._count.enrollments,
    assignmentCount: course._count.assignments,
    students: user.role === 'ADMIN' ? course.enrollments.map((e) => ({ ...e.student, enrolledAt: e.enrolledAt })) : undefined,
    createdAt: course.createdAt,
  };
};

const getCourseAssignments = async (courseId, user) => {
  // Reuses access control check
  const course = await getCourseById(courseId, user);

  if (user.role === 'ADMIN') {
    const [assignments, totalGroups] = await Promise.all([
      prisma.assignment.findMany({
        where: { courseId },
        orderBy: { dueDate: 'asc' },
        include: {
          targets: true,
          submissions: true,
          _count: { select: { submissions: true } },
        },
      }),
      prisma.group.count(),
    ]);

    const enrolledCount = course.enrolledStudentsCount;
    const enriched = assignments.map((assignment) => {
      const targetAll = assignment.targets.some((t) => t.targetAllStudents);
      const isIndividual = assignment.submissionType === 'INDIVIDUAL';
      const totalExpected = isIndividual
        ? enrolledCount
        : targetAll
        ? totalGroups
        : assignment.targets.filter((t) => t.groupId).length;
      const submittedCount = assignment.submissions.length;
      const acknowledgedCount = assignment.submissions.filter(
        (s) => s.status === 'ACKNOWLEDGED' || Boolean(s.acknowledgedAt)
      ).length;

      return {
        id: assignment.id,
        title: assignment.title,
        description: assignment.description,
        dueDate: assignment.dueDate,
        oneDriveLink: assignment.oneDriveLink,
        submissionType: assignment.submissionType,
        createdAt: assignment.createdAt,
        targetAllStudents: targetAll,
        totalExpected,
        submittedCount,
        acknowledgedCount,
        pendingCount: Math.max(0, totalExpected - submittedCount),
        completionRate: totalExpected > 0 ? Math.round((submittedCount / totalExpected) * 100) : 0,
        acknowledgmentRate: submittedCount > 0 ? Math.round((acknowledgedCount / submittedCount) * 100) : 0,
        isOverdue: new Date(assignment.dueDate).getTime() < Date.now(),
      };
    });

    return { course, assignments: enriched };
  }

  // Student view
  const groupId = user.groupMembership?.groupId || null;
  const assignments = await prisma.assignment.findMany({
    where: {
      courseId,
      OR: [
        { submissionType: 'INDIVIDUAL' },
        {
          targets: {
            some: groupId
              ? { OR: [{ targetAllStudents: true }, { groupId }] }
              : { targetAllStudents: true },
          },
        },
      ],
    },
    orderBy: { dueDate: 'asc' },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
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

    return {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      oneDriveLink: assignment.oneDriveLink,
      submissionType: assignment.submissionType,
      createdAt: assignment.createdAt,
      createdBy: assignment.createdBy,
      status,
      submission: submission
        ? {
            id: submission.id,
            status: submission.status,
            confirmedAt: submission.confirmedAt,
            confirmedBy: submission.confirmedBy,
            acknowledgedAt: submission.acknowledgedAt,
            acknowledgedBy: submission.acknowledgedBy,
            submissionContent: submission.submissionContent,
          }
        : null,
    };
  });

  return { course, assignments: formatted };
};

const createCourse = async ({ name, code, description }, professor) => {
  const existing = await prisma.course.findUnique({ where: { code } });
  if (existing) {
    throw new ApiError(409, `A course with code "${code}" already exists.`);
  }

  return prisma.course.create({
    data: {
      name,
      code,
      description: description || null,
      professorId: professor.id,
    },
    include: {
      professor: { select: { id: true, name: true, email: true } },
      _count: { select: { enrollments: true, assignments: true } },
    },
  });
};

const enrollStudent = async (courseId, payload, professor) => {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw new ApiError(404, 'Course not found.');
  if (course.professorId !== professor.id) {
    throw new ApiError(403, 'You can only manage enrollments for your own courses.');
  }

  const raw = (payload.identifier || payload.email || payload.studentId || '').trim();
  const student = await prisma.user.findFirst({
    where: {
      role: 'STUDENT',
      OR: [{ id: raw }, { email: raw.toLowerCase() }, { studentId: raw.toUpperCase() }],
    },
    select: { id: true, name: true, email: true, studentId: true },
  });

  if (!student) {
    throw new ApiError(404, 'No student found with that identifier.');
  }

  const enrollment = await prisma.courseEnrollment.upsert({
    where: { courseId_studentId: { courseId, studentId: student.id } },
    update: {},
    create: { courseId, studentId: student.id },
  });

  return { ...enrollment, student };
};

module.exports = {
  getCoursesForUser,
  getCourseById,
  getCourseAssignments,
  createCourse,
  enrollStudent,
};
