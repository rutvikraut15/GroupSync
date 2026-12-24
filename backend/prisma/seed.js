const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@12345';

async function main() {
  console.log('Seeding GroupSync database...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // 1. Seed Admin / Professor Account (Idempotent)
  const admin = await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || 'admin@groupsync.demo' },
    update: {},
    create: {
      name: process.env.ADMIN_NAME || 'Dr. Evelyn Carter',
      email: process.env.ADMIN_EMAIL || 'admin@groupsync.demo',
      passwordHash,
      role: 'ADMIN',
      studentId: null,
    },
  });

  // 2. Seed 10 Fictional Students
  const studentsData = [
    { name: 'Aarav Sharma', email: 'student1@groupsync.demo', studentId: 'CS2024001' },
    { name: 'Maya Patel', email: 'student2@groupsync.demo', studentId: 'CS2024002' },
    { name: 'Liam Brooks', email: 'student3@groupsync.demo', studentId: 'CS2024003' },
    { name: 'Sophia Chen', email: 'student4@groupsync.demo', studentId: 'CS2024004' },
    { name: 'Noah Rodriguez', email: 'student5@groupsync.demo', studentId: 'CS2024005' },
    { name: 'Priya Nair', email: 'student6@groupsync.demo', studentId: 'CS2024006' },
    { name: 'Ethan Kim', email: 'student7@groupsync.demo', studentId: 'CS2024007' },
    { name: 'Olivia Bennett', email: 'student8@groupsync.demo', studentId: 'CS2024008' },
    { name: 'Arjun Mehta', email: 'student9@groupsync.demo', studentId: 'CS2024009' },
    { name: 'Chloe Martin', email: 'student10@groupsync.demo', studentId: 'CS2024010' },
  ];

  const students = [];
  for (const data of studentsData) {
    const student = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        name: data.name,
        email: data.email,
        studentId: data.studentId,
        passwordHash,
        role: 'STUDENT',
      },
    });
    students.push(student);
  }

  // 3. Seed Courses (Idempotent via upsert on unique code)
  const courseCS401 = await prisma.course.upsert({
    where: { code: 'CS401' },
    update: {},
    create: {
      code: 'CS401',
      name: 'Distributed Systems & Architecture',
      description: 'Core concepts in distributed architectures, REST APIs, authentication, fault tolerance, and scalable system design.',
      professorId: admin.id,
    },
  });

  const courseCS402 = await prisma.course.upsert({
    where: { code: 'CS402' },
    update: {},
    create: {
      code: 'CS402',
      name: 'Database Engineering & Analytics',
      description: 'Relational database modeling, indexing strategies, query execution optimization, and analytical data pipelines.',
      professorId: admin.id,
    },
  });

  const courseCS403 = await prisma.course.upsert({
    where: { code: 'CS403' },
    update: {},
    create: {
      code: 'CS403',
      name: 'Software Security & UX Engineering',
      description: 'Application security audits, JWT/RBAC hardening, WCAG accessibility compliance, and production UI engineering.',
      professorId: admin.id,
    },
  });

  // Enroll all students into all 3 courses idempotently
  const allCourses = [courseCS401, courseCS402, courseCS403];
  for (const course of allCourses) {
    for (const student of students) {
      await prisma.courseEnrollment.upsert({
        where: {
          courseId_studentId: {
            courseId: course.id,
            studentId: student.id,
          },
        },
        update: {},
        create: {
          courseId: course.id,
          studentId: student.id,
        },
      });
    }
  }

  // Link any existing assignments without courseId to appropriate courses
  const unlinkedAssignments = await prisma.assignment.findMany({ where: { courseId: null } });
  for (const a of unlinkedAssignments) {
    const title = a.title.toLowerCase();
    let targetCourseId = courseCS401.id;
    if (title.includes('database') || title.includes('analytics') || title.includes('benchmark')) {
      targetCourseId = courseCS402.id;
    } else if (title.includes('security') || title.includes('accessibility') || title.includes('ux')) {
      targetCourseId = courseCS403.id;
    }
    await prisma.assignment.update({ where: { id: a.id }, data: { courseId: targetCourseId } });
  }

  // Ensure at least one INDIVIDUAL assignment exists
  const existingIndividual = await prisma.assignment.findFirst({
    where: { submissionType: 'INDIVIDUAL' },
  });

  const now = new Date();
  const daysFromNow = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  if (!existingIndividual) {
    const indAssignment = await prisma.assignment.create({
      data: {
        title: 'Individual SQL Query Optimization Lab',
        description:
          'Analyze the provided slow PostgreSQL queries individually. Submit your rewritten SQL queries along with EXPLAIN ANALYZE screenshots and a concise explanation of each index improvement.',
        dueDate: daysFromNow(7),
        oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs402-individual-sql-lab',
        submissionType: 'INDIVIDUAL',
        courseId: courseCS402.id,
        createdById: admin.id,
        targets: {
          create: [{ targetAllStudents: true, groupId: null }],
        },
      },
    });

    await prisma.submission.create({
      data: {
        assignmentId: indAssignment.id,
        studentId: students[0].id,
        groupId: null,
        confirmedById: students[0].id,
        confirmedAt: daysFromNow(-1),
        submissionContent: 'Completed query tuning report with composite B-tree indexes reducing latency from 820ms to 14ms.',
        status: 'ACKNOWLEDGED',
        acknowledgedById: students[0].id,
        acknowledgedAt: daysFromNow(-0.5),
      },
    });
  }

  // Skip creating duplicate groups/assignments if seed has already run
  const existingGroups = await prisma.group.count();
  if (existingGroups > 0) {
    console.log('Groups already exist. Courses, enrollments, and individual assignment synced idempotently.');
    return;
  }

  // 4. Seed 3 Academic Groups (leaving student9 and student10 ungrouped)
  const groupAlpha = await prisma.group.create({
    data: {
      name: 'Alpha Innovators',
      description: 'Focused on scalable distributed architectures, cloud deployment, and database optimization.',
      createdById: students[0].id,
      members: {
        create: [
          { userId: students[0].id, role: 'LEADER' },
          { userId: students[1].id, role: 'MEMBER' },
          { userId: students[2].id, role: 'MEMBER' },
        ],
      },
    },
  });

  const groupBeta = await prisma.group.create({
    data: {
      name: 'Beta Systems',
      description: 'Engineering team tackling API design, security audits, and automated testing workflows.',
      createdById: students[3].id,
      members: {
        create: [
          { userId: students[3].id, role: 'LEADER' },
          { userId: students[4].id, role: 'MEMBER' },
          { userId: students[5].id, role: 'MEMBER' },
        ],
      },
    },
  });

  const groupGamma = await prisma.group.create({
    data: {
      name: 'Gamma Analytics',
      description: 'Specialized in data modeling, visualization dashboards, and applied machine learning pipelines.',
      createdById: students[6].id,
      members: {
        create: [
          { userId: students[6].id, role: 'LEADER' },
          { userId: students[7].id, role: 'MEMBER' },
        ],
      },
    },
  });

  // 5. Seed Realistic Group Assignments linked to Courses
  const assignment1 = await prisma.assignment.create({
    data: {
      title: 'System Architecture & ER Diagram',
      description:
        'Submit a comprehensive system architecture document covering component boundaries, REST API contracts, authentication flow, and a normalized PostgreSQL ER diagram exported as PDF to OneDrive.',
      dueDate: daysFromNow(-4),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs401-architecture-er',
      submissionType: 'GROUP',
      courseId: courseCS401.id,
      createdById: admin.id,
      targets: {
        create: [{ targetAllStudents: true, groupId: null }],
      },
    },
  });

  const assignment2 = await prisma.assignment.create({
    data: {
      title: 'REST API Security & Auth Audit',
      description:
        'Review JWT handling, bcrypt hashing parameters, rate limiting, CORS configuration, and RBAC middleware. Upload your group audit report and threat matrix spreadsheet to the shared OneDrive folder.',
      dueDate: daysFromNow(3),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs403-security-audit',
      submissionType: 'GROUP',
      courseId: courseCS403.id,
      createdById: admin.id,
      targets: {
        create: [{ targetAllStudents: true, groupId: null }],
      },
    },
  });

  const assignment3 = await prisma.assignment.create({
    data: {
      title: 'Database Indexing & Query Benchmark',
      description:
        'Benchmark PostgreSQL query execution plans before and after adding composite indexes on high-cardinality columns. Include EXPLAIN ANALYZE outputs and recommendations in a single PDF.',
      dueDate: daysFromNow(9),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs402-db-benchmark',
      submissionType: 'GROUP',
      courseId: courseCS402.id,
      createdById: admin.id,
      targets: {
        create: [
          { targetAllStudents: false, groupId: groupAlpha.id },
          { targetAllStudents: false, groupId: groupBeta.id },
        ],
      },
    },
  });

  const assignment4 = await prisma.assignment.create({
    data: {
      title: 'Frontend Accessibility & UX Review',
      description:
        'Conduct a WCAG 2.1 AA audit across mobile, tablet, and desktop breakpoints. Document contrast ratios, keyboard navigation flows, and recommended component refinements.',
      dueDate: daysFromNow(14),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs403-ux-audit',
      submissionType: 'GROUP',
      courseId: courseCS403.id,
      createdById: admin.id,
      targets: {
        create: [{ targetAllStudents: true, groupId: null }],
      },
    },
  });

  const assignment5 = await prisma.assignment.create({
    data: {
      title: 'Capstone Analytics Proposal',
      description:
        'Targeted proposal for Gamma Analytics: define your KPI selection, aggregation queries, data refresh strategy, and dashboard wireframe screenshots.',
      dueDate: daysFromNow(-1),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs402-analytics-proposal',
      submissionType: 'GROUP',
      courseId: courseCS402.id,
      createdById: admin.id,
      targets: {
        create: [{ targetAllStudents: false, groupId: groupGamma.id }],
      },
    },
  });

  // 6. Seed Submissions (mix of acknowledged, submitted, pending, and overdue)
  await prisma.submission.createMany({
    data: [
      {
        assignmentId: assignment1.id,
        groupId: groupAlpha.id,
        confirmedById: students[0].id,
        confirmedAt: daysFromNow(-5),
        acknowledgedById: students[0].id,
        acknowledgedAt: daysFromNow(-4.8),
        status: 'ACKNOWLEDGED',
      },
      {
        assignmentId: assignment1.id,
        groupId: groupBeta.id,
        confirmedById: students[3].id,
        confirmedAt: daysFromNow(-4.5),
        status: 'SUBMITTED',
      },
      {
        assignmentId: assignment2.id,
        groupId: groupAlpha.id,
        confirmedById: students[0].id,
        confirmedAt: daysFromNow(-1),
        status: 'SUBMITTED',
      },
    ],
  });

  // 7. Seed Realistic Activity Logs
  await prisma.activityLog.createMany({
    data: [
      {
        userId: students[0].id,
        groupId: groupAlpha.id,
        action: 'GROUP_CREATED',
        description: 'Aarav Sharma created the group "Alpha Innovators".',
        createdAt: daysFromNow(-12),
      },
      {
        userId: students[0].id,
        groupId: groupAlpha.id,
        action: 'MEMBER_ADDED',
        description: 'Aarav Sharma added Maya Patel to Alpha Innovators.',
        createdAt: daysFromNow(-11),
      },
      {
        userId: students[0].id,
        groupId: groupAlpha.id,
        action: 'MEMBER_ADDED',
        description: 'Aarav Sharma added Liam Brooks to Alpha Innovators.',
        createdAt: daysFromNow(-11),
      },
      {
        userId: students[3].id,
        groupId: groupBeta.id,
        action: 'GROUP_CREATED',
        description: 'Sophia Chen created the group "Beta Systems".',
        createdAt: daysFromNow(-10),
      },
      {
        userId: students[6].id,
        groupId: groupGamma.id,
        action: 'GROUP_CREATED',
        description: 'Ethan Kim created the group "Gamma Analytics".',
        createdAt: daysFromNow(-9),
      },
      {
        userId: admin.id,
        groupId: null,
        action: 'ASSIGNMENT_CREATED',
        description: 'Dr. Evelyn Carter published "System Architecture & ER Diagram" for CS401.',
        createdAt: daysFromNow(-8),
      },
      {
        userId: students[0].id,
        groupId: groupAlpha.id,
        action: 'SUBMISSION_CONFIRMED',
        description: 'Aarav Sharma confirmed submission for "System Architecture & ER Diagram".',
        createdAt: daysFromNow(-5),
      },
      {
        userId: students[0].id,
        groupId: groupAlpha.id,
        action: 'SUBMISSION_ACKNOWLEDGED',
        description: 'Aarav Sharma acknowledged group submission for "System Architecture & ER Diagram".',
        createdAt: daysFromNow(-4.8),
      },
      {
        userId: students[3].id,
        groupId: groupBeta.id,
        action: 'SUBMISSION_CONFIRMED',
        description: 'Sophia Chen confirmed submission for "System Architecture & ER Diagram".',
        createdAt: daysFromNow(-4.5),
      },
      {
        userId: admin.id,
        groupId: null,
        action: 'ASSIGNMENT_CREATED',
        description: 'Dr. Evelyn Carter published "REST API Security & Auth Audit" for CS403.',
        createdAt: daysFromNow(-3),
      },
    ],
  });

  console.log('Seed complete!');
  console.log(`Courses: CS401, CS402, CS403`);
  console.log(`Admin: ${admin.email} / ${DEMO_PASSWORD}`);
  console.log(`Students: student1@groupsync.demo .. student10@groupsync.demo / ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
