const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = process.env.CUSTOM_ADMIN_PASSWORD || 'Admin@9096';

const STUDENT_EMAIL = 'rutvikraut15@gmail.com';
const STUDENT_PASSWORD = process.env.CUSTOM_STUDENT_PASSWORD || 'Rutvik@9096';

async function main() {
  console.log('Seeding custom Admin and Student dummy records...');

  const [adminHash, studentHash] = await Promise.all([
    bcrypt.hash(ADMIN_PASSWORD, 12),
    bcrypt.hash(STUDENT_PASSWORD, 12),
  ]);

  // 1. Upsert Admin account (admin@gmail.com / Admin@9096)
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash: adminHash, role: 'ADMIN' },
    create: {
      name: 'System Admin',
      email: ADMIN_EMAIL,
      passwordHash: adminHash,
      role: 'ADMIN',
      studentId: null,
    },
  });
  console.log(`Admin ready: ${admin.email} (role: ${admin.role})`);

  // 2. Upsert Student account (rutvikraut15@gmail.com / Rutvik@9096)
  const existingStudent = await prisma.user.findUnique({ where: { email: STUDENT_EMAIL } });
  const student = existingStudent
    ? await prisma.user.update({
        where: { email: STUDENT_EMAIL },
        data: { passwordHash: studentHash, role: 'STUDENT' },
      })
    : await prisma.user.create({
        data: {
          name: 'Rutvik Raut',
          email: STUDENT_EMAIL,
          studentId: 'KD2025AI025',
          passwordHash: studentHash,
          role: 'STUDENT',
        },
      });
  console.log(`Student ready: ${student.email} (studentId: ${student.studentId})`);

  // 3. Ensure at least two teammate students exist for group collaboration
  const teammatesData = [
    { name: 'Aarav Sharma', email: 'student1@groupsync.demo', studentId: 'CS2024001' },
    { name: 'Maya Patel', email: 'student2@groupsync.demo', studentId: 'CS2024002' },
    { name: 'Arjun Mehta', email: 'student9@groupsync.demo', studentId: 'CS2024009' },
    { name: 'Chloe Martin', email: 'student10@groupsync.demo', studentId: 'CS2024010' },
  ];
  const demoHash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'Demo@12345', 12);
  const teammates = [];
  for (const data of teammatesData) {
    const t = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: { ...data, passwordHash: demoHash, role: 'STUDENT' },
    });
    teammates.push(t);
  }

  // 4. Create a group for Rutvik (if he is not already in one)
  const existingMembership = await prisma.groupMember.findUnique({
    where: { userId: student.id },
    include: { group: true },
  });

  let rutvikGroup = existingMembership?.group || null;
  if (!rutvikGroup) {
    rutvikGroup = await prisma.group.findFirst({ where: { name: 'Rutvik Innovators' } });
  }
  if (!rutvikGroup) {
    // Only add teammates who aren't already in a group
    const availableTeammates = [];
    for (const t of teammates.slice(0, 2)) {
      const m = await prisma.groupMember.findUnique({ where: { userId: t.id } });
      if (!m) availableTeammates.push(t);
    }

    rutvikGroup = await prisma.group.create({
      data: {
        name: 'Rutvik Innovators',
        description: 'Core full-stack project team building, testing, and deploying GroupSync.',
        createdById: student.id,
        members: {
          create: [
            { userId: student.id, role: 'LEADER' },
            ...availableTeammates.map((t) => ({ userId: t.id, role: 'MEMBER' })),
          ],
        },
      },
    });
    console.log(`Created group: ${rutvikGroup.name}`);
  } else {
    console.log(`Student already belongs to group: ${rutvikGroup.name}`);
  }

  // 5. Create realistic assignments owned by admin@gmail.com (idempotent by title)
  const now = new Date();
  const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  const assignmentsInput = [
    {
      title: 'Cloud Deployment & CORS Audit',
      description:
        'Verify frontend (Netlify), backend (Render), and PostgreSQL (Neon) integration. Document CORS origins, environment variables, and health-check responses.',
      dueDate: daysFromNow(-2),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cloud-cors-audit',
      targetAll: true,
    },
    {
      title: 'API Authentication & RBAC Testing',
      description:
        'Test JWT login/register flows, password hashing, and role-based access control across Student and Admin endpoints. Upload the test report PDF.',
      dueDate: daysFromNow(4),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-auth-rbac-testing',
      targetAll: true,
    },
    {
      title: 'Database Schema & Query Optimization',
      description:
        'Review Prisma indexes, foreign keys, and Neon connection pooling. Submit EXPLAIN ANALYZE screenshots and optimization notes.',
      dueDate: daysFromNow(10),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-db-optimization',
      targetAll: false,
    },
    {
      title: 'Final Capstone Demo Presentation',
      description:
        'Prepare a 10-minute walkthrough covering student group creation, two-step submission confirmation, and admin monitoring dashboards.',
      dueDate: daysFromNow(-1),
      oneDriveLink: 'https://onedrive.live.com/?id=groupsync-capstone-demo',
      targetAll: true,
    },
  ];

  const assignments = [];
  for (const item of assignmentsInput) {
    let a = await prisma.assignment.findFirst({ where: { title: item.title } });
    if (!a) {
      a = await prisma.assignment.create({
        data: {
          title: item.title,
          description: item.description,
          dueDate: item.dueDate,
          oneDriveLink: item.oneDriveLink,
          createdById: admin.id,
          targets: {
            create: item.targetAll
              ? [{ targetAllStudents: true, groupId: null }]
              : [{ targetAllStudents: false, groupId: rutvikGroup.id }],
          },
        },
      });
    }
    assignments.push(a);
  }

  // 6. Confirm submission for the first assignment so stats show completed + pending + overdue
  await prisma.submission.upsert({
    where: {
      assignmentId_groupId: {
        assignmentId: assignments[0].id,
        groupId: rutvikGroup.id,
      },
    },
    update: {},
    create: {
      assignmentId: assignments[0].id,
      groupId: rutvikGroup.id,
      confirmedById: student.id,
      confirmedAt: daysFromNow(-3),
      status: 'SUBMITTED',
    },
  });

  // 7. Add activity logs once for this group
  const existingLogs = await prisma.activityLog.count({
    where: { groupId: rutvikGroup.id, action: 'SUBMISSION_CONFIRMED' },
  });
  if (existingLogs === 0) {
    await prisma.activityLog.createMany({
      data: [
        {
          userId: student.id,
          groupId: rutvikGroup.id,
          action: 'GROUP_CREATED',
          description: `${student.name} created the group "${rutvikGroup.name}".`,
          createdAt: daysFromNow(-6),
        },
        {
          userId: admin.id,
          groupId: null,
          action: 'ASSIGNMENT_CREATED',
          description: `System Admin published "${assignments[0].title}" for all groups.`,
          createdAt: daysFromNow(-5),
        },
        {
          userId: student.id,
          groupId: rutvikGroup.id,
          action: 'SUBMISSION_CONFIRMED',
          description: `${student.name} confirmed submission for "${assignments[0].title}".`,
          createdAt: daysFromNow(-3),
        },
        {
          userId: admin.id,
          groupId: null,
          action: 'ASSIGNMENT_CREATED',
          description: `System Admin published "${assignments[1].title}" for all groups.`,
          createdAt: daysFromNow(-1),
        },
      ],
    });
  }

  const [users, groups, totalAssignments, submissions, logs] = await Promise.all([
    prisma.user.count(),
    prisma.group.count(),
    prisma.assignment.count(),
    prisma.submission.count(),
    prisma.activityLog.count(),
  ]);

  console.log('Custom seed complete!');
  console.log(`Admin login   : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`Student login : ${STUDENT_EMAIL} / ${STUDENT_PASSWORD}`);
  console.log(
    `DB totals -> Users: ${users}, Groups: ${groups}, Assignments: ${totalAssignments}, Submissions: ${submissions}, ActivityLogs: ${logs}`
  );
}

main()
  .catch((error) => {
    console.error('Custom seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
