const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@12345';

async function main() {
  console.log('Enriching GroupSync database with additional realistic dummy data...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // Ensure admin exists and has known demo password
  const admin = await prisma.user.upsert({
    where: { email: 'admin@groupsync.demo' },
    update: { passwordHash, role: 'ADMIN' },
    create: {
      name: 'Dr. Evelyn Carter',
      email: 'admin@groupsync.demo',
      passwordHash,
      role: 'ADMIN',
      studentId: null,
    },
  });

  // Add 4 extra students (total 14+)
  const extraStudentsData = [
    { name: 'Rohan Deshmukh', email: 'student11@groupsync.demo', studentId: 'CS2024011' },
    { name: 'Ananya Iyer', email: 'student12@groupsync.demo', studentId: 'CS2024012' },
    { name: 'Lucas Fernandez', email: 'student13@groupsync.demo', studentId: 'CS2024013' },
    { name: 'Zara Khan', email: 'student14@groupsync.demo', studentId: 'CS2024014' },
  ];

  const extraStudents = [];
  for (const data of extraStudentsData) {
    const s = await prisma.user.upsert({
      where: { email: data.email },
      update: { passwordHash },
      create: { ...data, passwordHash, role: 'STUDENT' },
    });
    extraStudents.push(s);
  }

  // Ensure Delta Cloud group exists
  let deltaGroup = await prisma.group.findFirst({ where: { name: 'Delta Cloud' } });
  if (!deltaGroup) {
    deltaGroup = await prisma.group.create({
      data: {
        name: 'Delta Cloud',
        description: 'Cloud-native engineering squad focusing on Docker, CI/CD pipelines, and observability.',
        createdById: extraStudents[0].id,
        members: {
          create: [
            { userId: extraStudents[0].id, role: 'LEADER' },
            { userId: extraStudents[1].id, role: 'MEMBER' },
            { userId: extraStudents[2].id, role: 'MEMBER' },
          ],
        },
      },
    });
  }

  const now = new Date();
  const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  // Add 2 extra assignments if not present
  const existingTitles = new Set((await prisma.assignment.findMany({ select: { title: true } })).map((a) => a.title));

  let ciAssignment = await prisma.assignment.findFirst({ where: { title: 'Docker & CI/CD Pipeline Setup' } });
  if (!ciAssignment && !existingTitles.has('Docker & CI/CD Pipeline Setup')) {
    ciAssignment = await prisma.assignment.create({
      data: {
        title: 'Docker & CI/CD Pipeline Setup',
        description:
          'Containerize the frontend and backend services with Docker Compose, configure health checks, and document your automated GitHub Actions build pipeline in PDF format on OneDrive.',
        dueDate: daysFromNow(6),
        oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs401-docker-cicd',
        createdById: admin.id,
        targets: { create: [{ targetAllStudents: true, groupId: null }] },
      },
    });
  }

  let perfAssignment = await prisma.assignment.findFirst({ where: { title: 'Load Testing & Latency Report' } });
  if (!perfAssignment && !existingTitles.has('Load Testing & Latency Report')) {
    perfAssignment = await prisma.assignment.create({
      data: {
        title: 'Load Testing & Latency Report',
        description:
          'Run k6 or Artillery load tests against core REST endpoints. Summarize p50, p95, and p99 response times and identify bottlenecks.',
        dueDate: daysFromNow(18),
        oneDriveLink: 'https://onedrive.live.com/?id=groupsync-cs401-load-testing',
        createdById: admin.id,
        targets: { create: [{ targetAllStudents: true, groupId: null }] },
      },
    });
  }

  // Add submissions for Delta Cloud and additional groups
  const archAssignment = await prisma.assignment.findFirst({ where: { title: 'System Architecture & ER Diagram' } });
  const secAssignment = await prisma.assignment.findFirst({ where: { title: 'REST API Security & Auth Audit' } });

  const submissionPairs = [
    archAssignment && { assignmentId: archAssignment.id, groupId: deltaGroup.id, confirmedById: extraStudents[0].id, confirmedAt: daysFromNow(-3) },
    secAssignment && { assignmentId: secAssignment.id, groupId: deltaGroup.id, confirmedById: extraStudents[0].id, confirmedAt: daysFromNow(-1) },
    ciAssignment && { assignmentId: ciAssignment.id, groupId: deltaGroup.id, confirmedById: extraStudents[0].id, confirmedAt: daysFromNow(-0.5) },
  ].filter(Boolean);

  for (const sub of submissionPairs) {
    await prisma.submission.upsert({
      where: {
        assignmentId_groupId: {
          assignmentId: sub.assignmentId,
          groupId: sub.groupId,
        },
      },
      update: {},
      create: {
        ...sub,
        status: 'SUBMITTED',
      },
    });
  }

  // Add activity logs if Delta Cloud activity isn't logged yet
  const deltaLogCount = await prisma.activityLog.count({ where: { groupId: deltaGroup.id } });
  if (deltaLogCount === 0) {
    await prisma.activityLog.createMany({
      data: [
        {
          userId: extraStudents[0].id,
          groupId: deltaGroup.id,
          action: 'GROUP_CREATED',
          description: 'Rohan Deshmukh created the group "Delta Cloud".',
          createdAt: daysFromNow(-7),
        },
        {
          userId: extraStudents[0].id,
          groupId: deltaGroup.id,
          action: 'MEMBER_ADDED',
          description: 'Rohan Deshmukh added Ananya Iyer and Lucas Fernandez to Delta Cloud.',
          createdAt: daysFromNow(-6),
        },
        {
          userId: extraStudents[0].id,
          groupId: deltaGroup.id,
          action: 'SUBMISSION_CONFIRMED',
          description: 'Rohan Deshmukh confirmed submission for "System Architecture & ER Diagram".',
          createdAt: daysFromNow(-3),
        },
        {
          userId: extraStudents[0].id,
          groupId: deltaGroup.id,
          action: 'SUBMISSION_CONFIRMED',
          description: 'Rohan Deshmukh confirmed submission for "REST API Security & Auth Audit".',
          createdAt: daysFromNow(-1),
        },
      ],
    });
  }

  // Summary counts
  const [users, groups, assignments, submissions, logs] = await Promise.all([
    prisma.user.count(),
    prisma.group.count(),
    prisma.assignment.count(),
    prisma.submission.count(),
    prisma.activityLog.count(),
  ]);

  console.log(`Database totals -> Users: ${users}, Groups: ${groups}, Assignments: ${assignments}, Submissions: ${submissions}, ActivityLogs: ${logs}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
