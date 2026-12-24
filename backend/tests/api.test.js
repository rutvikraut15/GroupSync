process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests-only';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Mock Prisma Client so API & business logic tests run deterministically without a live DB
jest.mock('../src/config/prisma', () => ({
  user: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  },
  group: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    count: jest.fn(),
  },
  groupMember: {
    findUnique: jest.fn(),
    create: jest.fn(),
    delete: jest.fn(),
  },
  assignment: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  assignmentTarget: {
    createMany: jest.fn(),
    deleteMany: jest.fn(),
  },
  course: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
  },
  courseEnrollment: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    upsert: jest.fn(),
    count: jest.fn(),
  },
  submission: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  activityLog: {
    create: jest.fn(),
    findMany: jest.fn(),
  },
  $transaction: jest.fn(async (callback) => callback(require('../src/config/prisma'))),
  $disconnect: jest.fn(),
}));

const prisma = require('../src/config/prisma');
const app = require('../src/app');

const signTestToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });

const mockAdmin = {
  id: 'admin-1',
  name: 'Dr. Evelyn Carter',
  email: 'admin@groupsync.demo',
  studentId: null,
  role: 'ADMIN',
  createdAt: new Date(),
  updatedAt: new Date(),
  groupMembership: null,
};

const mockLeader = {
  id: 'student-1',
  name: 'Aarav Sharma',
  email: 'student1@groupsync.demo',
  studentId: 'CS2024001',
  role: 'STUDENT',
  createdAt: new Date(),
  updatedAt: new Date(),
  groupMembership: {
    id: 'gm-1',
    groupId: 'group-1',
    role: 'LEADER',
    joinedAt: new Date(),
    group: { id: 'group-1', name: 'Alpha Innovators' },
  },
};

const mockMember = {
  id: 'student-2',
  name: 'Maya Patel',
  email: 'student2@groupsync.demo',
  studentId: 'CS2024002',
  role: 'STUDENT',
  createdAt: new Date(),
  updatedAt: new Date(),
  groupMembership: {
    id: 'gm-2',
    groupId: 'group-1',
    role: 'MEMBER',
    joinedAt: new Date(),
    group: { id: 'group-1', name: 'Alpha Innovators' },
  },
};

const mockUngrouped = {
  id: 'student-9',
  name: 'Arjun Mehta',
  email: 'student9@groupsync.demo',
  studentId: 'CS2024009',
  role: 'STUDENT',
  createdAt: new Date(),
  updatedAt: new Date(),
  groupMembership: null,
};

describe('GroupSync REST API — Core Security & Business Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Health Check', () => {
    it('GET /api/health returns 200 ok', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
    });
  });

  describe('Authentication & Public Registration', () => {
    it('POST /api/auth/register creates a STUDENT account and ignores any injected role field', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: 'new-user-1',
        name: 'Test Student',
        email: 'new@groupsync.demo',
        studentId: 'CS2024999',
        role: 'STUDENT',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prisma.activityLog.create.mockResolvedValue({ id: 'log-1' });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Test Student',
        email: 'new@groupsync.demo',
        studentId: 'cs2024999',
        password: 'Password123',
        role: 'ADMIN', // attempt privilege escalation
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('STUDENT');
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ role: 'STUDENT', studentId: 'CS2024999' }),
        })
      );
    });

    it('POST /api/auth/register rejects weak password', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Weak Pass',
        email: 'weak@groupsync.demo',
        studentId: 'CS2024998',
        password: 'short',
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/auth/login returns JWT and never exposes passwordHash', async () => {
      const hash = await bcrypt.hash('Demo@12345', 10);
      prisma.user.findUnique.mockResolvedValue({ ...mockLeader, passwordHash: hash });

      const res = await request(app).post('/api/auth/login').send({
        email: mockLeader.email,
        password: 'Demo@12345',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeTruthy();
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects requests without Authorization header with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects requests with invalid JWT with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(res.status).toBe(401);
    });
  });

  describe('Role-Based Authorization (RBAC)', () => {
    it('blocks STUDENT from accessing /api/admin/dashboard with 403', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      const token = signTestToken(mockLeader);

      const res = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks STUDENT from creating assignments with 403', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      const token = signTestToken(mockLeader);

      const res = await request(app)
        .post('/api/assignments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Hacked Assignment',
          description: 'Unauthorized attempt to create an assignment.',
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          oneDriveLink: 'https://onedrive.live.com/?id=test',
          targetAllStudents: true,
        });

      expect(res.status).toBe(403);
    });

    it('allows ADMIN to create a valid assignment', async () => {
      prisma.user.findUnique.mockResolvedValue(mockAdmin);
      prisma.assignment.create.mockResolvedValue({
        id: 'assign-1',
        title: 'Security Audit Report',
      });
      prisma.assignmentTarget.createMany.mockResolvedValue({ count: 1 });
      prisma.activityLog.create.mockResolvedValue({ id: 'log-2' });
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        title: 'Security Audit Report',
        description: 'Complete security audit of REST endpoints.',
        oneDriveLink: 'https://onedrive.live.com/?id=audit',
        targets: [{ id: 't-1', targetAllStudents: true, groupId: null }],
        _count: { submissions: 0 },
      });

      const token = signTestToken(mockAdmin);
      const res = await request(app)
        .post('/api/assignments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Security Audit Report',
          description: 'Complete security audit of REST endpoints.',
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          oneDriveLink: 'https://onedrive.live.com/?id=audit',
          targetAllStudents: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe('assign-1');
    });

    it('rejects assignment creation with invalid OneDrive link protocol', async () => {
      prisma.user.findUnique.mockResolvedValue(mockAdmin);
      const token = signTestToken(mockAdmin);

      const res = await request(app)
        .post('/api/assignments')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Bad Link Assignment',
          description: 'Testing javascript URL rejection for security.',
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          oneDriveLink: 'javascript:alert(1)',
          targetAllStudents: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Group Management Business Rules', () => {
    it('prevents a student who already belongs to a group from creating another group (409)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.groupMember.findUnique.mockResolvedValue({
        id: 'gm-1',
        groupId: 'group-1',
        group: { name: 'Alpha Innovators' },
      });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Second Group', description: 'Should fail.' });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already belong/i);
    });

    it('blocks non-leader group member from adding members (403)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockMember);
      prisma.group.findUnique.mockResolvedValue({
        id: 'group-1',
        name: 'Alpha Innovators',
        members: [
          { userId: 'student-1', role: 'LEADER' },
          { userId: 'student-2', role: 'MEMBER' },
        ],
      });

      const token = signTestToken(mockMember);
      const res = await request(app)
        .post('/api/groups/group-1/members')
        .set('Authorization', `Bearer ${token}`)
        .send({ identifier: 'CS2024009' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/leader/i);
    });

    it('prevents adding a student who already belongs to another group (409)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.group.findUnique.mockResolvedValue({
        id: 'group-1',
        name: 'Alpha Innovators',
        members: [{ userId: 'student-1', role: 'LEADER' }],
      });
      prisma.user.findFirst.mockResolvedValue({
        id: 'student-5',
        name: 'Noah Rodriguez',
        email: 'student5@groupsync.demo',
        studentId: 'CS2024005',
        groupMembership: { groupId: 'group-2', group: { id: 'group-2', name: 'Beta Systems' } },
      });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .post('/api/groups/group-1/members')
        .set('Authorization', `Bearer ${token}`)
        .send({ identifier: 'student5@groupsync.demo' });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already belongs to another group/i);
    });
  });

  describe('Two-Step Submission Verification Business Rules', () => {
    it('blocks a non-leader group member from confirming submission (403)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockMember);
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        title: 'Architecture Report',
        submissionType: 'GROUP',
        targets: [{ targetAllStudents: true, groupId: null }],
      });
      prisma.groupMember.findUnique.mockResolvedValue({
        userId: mockMember.id,
        groupId: 'group-1',
        role: 'MEMBER',
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });

      const token = signTestToken(mockMember);
      const res = await request(app)
        .post('/api/submissions/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-1' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/leader/i);
    });

    it('blocks submission for an assignment not targeted to the student group (403)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.groupMember.findUnique.mockResolvedValue({
        userId: mockLeader.id,
        groupId: 'group-1',
        role: 'LEADER',
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-gamma-only',
        title: 'Gamma Only Task',
        targets: [{ targetAllStudents: false, groupId: 'group-3' }],
      });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .post('/api/submissions/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-gamma-only' });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/not assigned/i);
    });

    it('prevents duplicate submission confirmation by the same group (409)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.groupMember.findUnique.mockResolvedValue({
        userId: mockLeader.id,
        groupId: 'group-1',
        role: 'LEADER',
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        title: 'Architecture Report',
        targets: [{ targetAllStudents: true, groupId: null }],
      });
      prisma.submission.findUnique.mockResolvedValue({
        id: 'sub-existing',
        assignmentId: 'assign-1',
        groupId: 'group-1',
      });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .post('/api/submissions/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-1' });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already been confirmed/i);
    });

    it('allows group leader to confirm submission for an eligible unsubmitted assignment (201)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.groupMember.findUnique.mockResolvedValue({
        userId: mockLeader.id,
        groupId: 'group-1',
        role: 'LEADER',
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-2',
        title: 'REST API Security Audit',
        targets: [{ targetAllStudents: true, groupId: null }],
      });
      prisma.submission.findUnique.mockResolvedValue(null);
      prisma.submission.create.mockResolvedValue({
        id: 'sub-new',
        assignmentId: 'assign-2',
        groupId: 'group-1',
        confirmedById: mockLeader.id,
        status: 'SUBMITTED',
        confirmedAt: new Date(),
        assignment: { id: 'assign-2', title: 'REST API Security Audit' },
        group: { id: 'group-1', name: 'Alpha Innovators' },
        confirmedBy: { id: mockLeader.id, name: mockLeader.name, studentId: mockLeader.studentId },
      });
      prisma.activityLog.create.mockResolvedValue({ id: 'log-3' });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .post('/api/submissions/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-2' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('SUBMITTED');
    });

    it('blocks ungrouped student from confirming submission (400)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUngrouped);
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        title: 'Architecture Report',
        submissionType: 'GROUP',
        targets: [{ targetAllStudents: true, groupId: null }],
      });
      prisma.groupMember.findUnique.mockResolvedValue(null);

      const token = signTestToken(mockUngrouped);
      const res = await request(app)
        .post('/api/submissions/confirm')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-1' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/join a group/i);
    });
  });

  describe('Task 2 — Courses, Individual Submissions & Group Acknowledgment', () => {
    it('GET /api/courses returns enrolled courses for STUDENT', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.courseEnrollment.findMany.mockResolvedValue([
        {
          enrolledAt: new Date(),
          course: {
            id: 'course-1',
            name: 'Distributed Systems',
            code: 'CS401',
            description: 'Core architecture course',
            professor: { id: mockAdmin.id, name: mockAdmin.name, email: mockAdmin.email },
            _count: { enrollments: 10, assignments: 2 },
          },
        },
      ]);

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .get('/api/courses')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].code).toBe('CS401');
    });

    it('allows student to submit an INDIVIDUAL assignment without a group (201)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUngrouped);
      prisma.assignment.findUnique.mockResolvedValue({
        id: 'assign-ind',
        title: 'Individual SQL Lab',
        submissionType: 'INDIVIDUAL',
        courseId: null,
        targets: [{ targetAllStudents: true, groupId: null }],
      });
      prisma.submission.findUnique.mockResolvedValue(null);
      prisma.submission.create.mockResolvedValue({
        id: 'sub-ind-1',
        assignmentId: 'assign-ind',
        studentId: mockUngrouped.id,
        groupId: null,
        status: 'SUBMITTED',
        submissionContent: 'Completed lab notes',
      });
      prisma.activityLog.create.mockResolvedValue({ id: 'log-ind' });

      const token = signTestToken(mockUngrouped);
      const res = await request(app)
        .post('/api/submissions')
        .set('Authorization', `Bearer ${token}`)
        .send({ assignmentId: 'assign-ind', submissionContent: 'Completed lab notes' });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('SUBMITTED');
    });

    it('blocks non-leader member from acknowledging a GROUP submission (403)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockMember);
      prisma.submission.findUnique.mockResolvedValue({
        id: 'sub-grp-1',
        assignmentId: 'assign-1',
        groupId: 'group-1',
        status: 'SUBMITTED',
        acknowledgedAt: null,
        assignment: { id: 'assign-1', title: 'Architecture Report', submissionType: 'GROUP' },
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });
      prisma.groupMember.findUnique.mockResolvedValue({
        groupId: 'group-1',
        role: 'MEMBER',
      });

      const token = signTestToken(mockMember);
      const res = await request(app)
        .put('/api/submissions/sub-grp-1/acknowledge')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/group leader/i);
    });

    it('allows group leader to acknowledge a GROUP submission (200)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.submission.findUnique.mockResolvedValue({
        id: 'sub-grp-1',
        assignmentId: 'assign-1',
        groupId: 'group-1',
        status: 'SUBMITTED',
        acknowledgedAt: null,
        assignment: { id: 'assign-1', title: 'Architecture Report', submissionType: 'GROUP' },
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });
      prisma.groupMember.findUnique.mockResolvedValue({
        groupId: 'group-1',
        role: 'LEADER',
      });
      prisma.submission.update.mockResolvedValue({
        id: 'sub-grp-1',
        assignmentId: 'assign-1',
        groupId: 'group-1',
        status: 'ACKNOWLEDGED',
        acknowledgedById: mockLeader.id,
        acknowledgedAt: new Date(),
      });
      prisma.activityLog.create.mockResolvedValue({ id: 'log-ack' });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .put('/api/submissions/sub-grp-1/acknowledge')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('ACKNOWLEDGED');
    });

    it('prevents duplicate acknowledgment on an already acknowledged submission (409)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockLeader);
      prisma.submission.findUnique.mockResolvedValue({
        id: 'sub-grp-1',
        assignmentId: 'assign-1',
        groupId: 'group-1',
        status: 'ACKNOWLEDGED',
        acknowledgedAt: new Date(),
        assignment: { id: 'assign-1', title: 'Architecture Report', submissionType: 'GROUP' },
        group: { id: 'group-1', name: 'Alpha Innovators' },
      });

      const token = signTestToken(mockLeader);
      const res = await request(app)
        .put('/api/submissions/sub-grp-1/acknowledge')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already been acknowledged/i);
    });
  });
});
