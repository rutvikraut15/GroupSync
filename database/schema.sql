-- GroupSync Task 2 — PostgreSQL Schema Reference (generated from Prisma schema)
-- Note: Use `npx prisma db push` or `npx prisma migrate deploy` inside `backend/` for authoritative migration management.

CREATE TYPE "Role" AS ENUM ('STUDENT', 'ADMIN');
CREATE TYPE "GroupRole" AS ENUM ('LEADER', 'MEMBER');
CREATE TYPE "SubmissionType" AS ENUM ('GROUP', 'INDIVIDUAL');
CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'ACKNOWLEDGED');

CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "studentId" TEXT UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'STUDENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "courses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "professorId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "course_students" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE,
    "studentId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE ("courseId", "studentId")
);

CREATE TABLE "groups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "group_members" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL REFERENCES "groups"("id") ON DELETE CASCADE,
    "userId" TEXT NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
    "role" "GroupRole" NOT NULL DEFAULT 'MEMBER',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE ("groupId", "userId")
);

CREATE TABLE "assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "oneDriveLink" TEXT NOT NULL,
    "submissionType" "SubmissionType" NOT NULL DEFAULT 'GROUP',
    "courseId" TEXT REFERENCES "courses"("id") ON DELETE SET NULL,
    "createdById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "assignment_targets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentId" TEXT NOT NULL REFERENCES "assignments"("id") ON DELETE CASCADE,
    "groupId" TEXT REFERENCES "groups"("id") ON DELETE CASCADE,
    "targetAllStudents" BOOLEAN NOT NULL DEFAULT false,
    UNIQUE ("assignmentId", "groupId")
);

CREATE TABLE "submissions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentId" TEXT NOT NULL REFERENCES "assignments"("id") ON DELETE CASCADE,
    "groupId" TEXT REFERENCES "groups"("id") ON DELETE CASCADE,
    "studentId" TEXT REFERENCES "users"("id") ON DELETE CASCADE,
    "submissionContent" TEXT,
    "confirmedById" TEXT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledgedById" TEXT REFERENCES "users"("id") ON DELETE RESTRICT,
    "acknowledgedAt" TIMESTAMP(3),
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE ("assignmentId", "groupId"),
    UNIQUE ("assignmentId", "studentId")
);

CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "groupId" TEXT REFERENCES "groups"("id") ON DELETE SET NULL,
    "action" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
