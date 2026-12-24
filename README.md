# GroupSync — Academic Collaboration & Assignment Management System

GroupSync is a full-stack, role-based academic collaboration platform designed for universities and student project teams. It enables students to form single-leader academic groups, browse targeted assignments with OneDrive submission links, and confirm submissions through a verified two-step workflow. Professors/Admins manage assignments, target all or specific groups, monitor group-by-group submission status, and analyze completion trends through interactive dashboards backed by PostgreSQL.

Built as a production-quality technical evaluation submission for **Joineazy (Full Stack Intern)**.

---

## Table of Contents

- [Problem Statement](#problem-statement)
- [Key Features & User Roles](#key-features--user-roles)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Database Schema & ER Diagram](#database-schema--er-diagram)
- [Folder Structure](#folder-structure)
- [REST API Reference](#rest-api-reference)
- [Environment Variables](#environment-variables)
- [Local Setup](#local-setup)
- [Docker Setup](#docker-setup)
- [Demo Credentials](#demo-credentials)
- [Testing](#testing)
- [Deployment Guide](#deployment-guide)
- [Security Considerations](#security-considerations)
- [Screenshots](#screenshots)
- [Future Improvements](#future-improvements)

---

## Problem Statement

Managing group-based academic assignments over email threads or spreadsheets creates common failure modes:
- Duplicate or conflicting group memberships across teams.
- Confusion about who submitted the assignment on behalf of a group.
- False completions when a student merely opens a submission link without uploading files.
- Limited visibility for professors into which specific groups are pending or overdue.

**GroupSync** solves these with database-enforced single-group membership, leader-only two-step submission confirmation, flexible assignment targeting, and real-time analytics dashboards.

---

## Key Features & User Roles

### Student Portal (`STUDENT`)
- **Authentication**: Secure registration (always creates `STUDENT` role) and JWT login.
- **Dashboard**: Total, completed, pending, and overdue counts, overall progress bar, current group summary, upcoming deadlines, and recent group activity.
- **Group Management**:
  - Create a group and become its sole `LEADER`.
  - Search available students by name, email, or student ID.
  - Add/remove members (leader-only).
  - Strict enforcement: a student cannot belong to multiple active groups.
- **Assignments**: Filter (`All`, `Pending`, `Submitted`, `Overdue`), search, sort, inspect full instructions, and access OneDrive links.
- **Two-Step Submission Verification**:
  - Opening the OneDrive link does **not** mark the assignment complete.
  - Step 1: Group leader clicks **"Yes, I have submitted"**.
  - Step 2: Confirmation modal verifies the group uploaded files to OneDrive before persisting to PostgreSQL with leader ID and timestamp.
- **Submission History & Profile**: View all confirmed group submissions and account details.

### Professor / Admin Portal (`ADMIN`)
- **Dashboard**: Summary metrics (students, groups, assignments, completed, pending, overdue), Recharts visualizations, group performance table, and platform activity feed.
- **Assignment Management**: Full CRUD (Create, Edit, Delete) with target selection (`All groups` or selected specific groups), OneDrive link validation, and due date management.
- **Assignment Monitoring**: Select any assignment to inspect group-by-group submission status, leader contact info, confirmer identity, and timestamp.
- **Group & Student Monitoring**: Searchable directories of all groups, member rosters, individual student group status, and completion progress.
- **Analytics & Reports**: Real-time charts for assignment completion %, status distribution (submitted vs pending vs overdue), and group-wise performance.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript (ES6+), Tailwind CSS, React Router DOM v6, Axios, Lucide React, Recharts, React Hook Form, Zod |
| **Backend** | Node.js, Express.js, REST API, JWT, bcryptjs, Prisma ORM, Helmet, CORS, Express Rate Limit, Morgan, Zod |
| **Database** | PostgreSQL 16 |
| **Testing** | Jest, Supertest |
| **DevOps / Deployment** | Docker, Docker Compose, Nginx, Vercel (frontend), Render (backend), Managed PostgreSQL |

---

## Architecture Overview

- **Backend**: Layered MVC-style architecture with strict separation of concerns:
  - `routes/` — endpoint definitions, middleware chains (`authenticate`, `authorize`, `validate`).
  - `controllers/` — HTTP request/response handling.
  - `services/` — core business logic, ownership checks, and Prisma transactions.
  - `validators/` — Zod schemas for incoming body validation.
  - `middleware/` — JWT verification, role authorization, rate limiting, centralized error handling (including Prisma error codes `P2002`, `P2025`, `P2003`).
- **Frontend**: Role-separated layouts (`StudentLayout` and `AdminLayout`) with shared reusable design-system components, Axios interceptors for JWT attachment and `401` session expiration handling, Context-based Auth and Toast notifications.

---

## Database Schema & ER Diagram

```mermaid
erDiagram
    User ||--o| GroupMember : "has at most one"
    User ||--o{ Group : "creates"
    User ||--o{ Assignment : "publishes"
    User ||--o{ Submission : "confirms"
    User ||--o{ ActivityLog : "generates"
    Group ||--o{ GroupMember : "contains"
    Group ||--o{ AssignmentTarget : "targeted by"
    Group ||--o{ Submission : "submits"
    Group ||--o{ ActivityLog : "logs"
    Assignment ||--o{ AssignmentTarget : "assigned via"
    Assignment ||--o{ Submission : "receives"

    User {
        string id PK
        string name
        string email UK
        string studentId UK "nullable for ADMIN"
        string passwordHash
        enum role "STUDENT | ADMIN"
        datetime createdAt
        datetime updatedAt
    }

    Group {
        string id PK
        string name
        string description "nullable"
        string createdById FK
        datetime createdAt
        datetime updatedAt
    }

    GroupMember {
        string id PK
        string groupId FK
        string userId FK, UK "enforces 1 group per student"
        enum role "LEADER | MEMBER"
        datetime joinedAt
    }

    Assignment {
        string id PK
        string title
        string description
        datetime dueDate
        string oneDriveLink
        string createdById FK
        datetime createdAt
        datetime updatedAt
    }

    AssignmentTarget {
        string id PK
        string assignmentId FK
        string groupId FK "nullable when targetAllStudents=true"
        boolean targetAllStudents
    }

    Submission {
        string id PK
        string assignmentId FK
        string groupId FK
        string confirmedById FK
        datetime confirmedAt
        enum status "SUBMITTED"
    }

    ActivityLog {
        string id PK
        string userId FK
        string groupId FK "nullable"
        string action
        string description
        datetime createdAt
    }
```

### Critical Database Constraints
- `GroupMember.userId` is `@unique`: guarantees at the **PostgreSQL level** that two simultaneous requests cannot add the same student to two different groups.
- `Submission` has `@@unique([assignmentId, groupId])`: enforces exactly **one submission confirmation per group per assignment**.
- Deleting an `Assignment` cascades cleanly to `AssignmentTarget` and `Submission` inside a transaction while logging the audit event in `ActivityLog`.
- Editing an `Assignment` preserves all existing confirmed `Submission` records.

---

## Folder Structure

```text
groupsync/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── config/          # env.js, prisma.js
│   │   ├── controllers/     # HTTP handlers
│   │   ├── middleware/      # auth, authorize, validate, rateLimiter, errorHandler
│   │   ├── routes/          # REST endpoint definitions
│   │   ├── services/        # Business logic & transactions
│   │   ├── utils/           # ApiError, response, asyncHandler, helpers
│   │   ├── validators/      # Zod schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   └── api.test.js      # Jest + Supertest API & business rule tests
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── assignments/ # AssignmentCard
│   │   │   ├── common/      # StatCard, StatusBadge, ProgressBar, DataTable, Modal, etc.
│   │   │   └── layout/      # Sidebar, Navbar
│   │   ├── context/         # AuthContext, ToastContext
│   │   ├── layouts/         # StudentLayout, AdminLayout
│   │   ├── pages/
│   │   │   ├── auth/        # Login, Register
│   │   │   ├── student/     # Dashboard, MyGroup, BrowseAssignments, Details, History
│   │   │   ├── admin/       # Dashboard, ManageAssignments, Form, Monitoring, Groups, Students, Analytics
│   │   │   └── ProfilePage.jsx
│   │   ├── routes/          # ProtectedRoute
│   │   ├── services/        # Axios API client
│   │   ├── utils/           # Date/status/error formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vercel.json
│   └── package.json
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## REST API Reference

All responses follow a consistent JSON envelope:

```json
{ "success": true, "message": "Description", "data": {} }
{ "success": false, "message": "Error reason" }
```

| Group | Method | Endpoint | Access | Description |
| --- | --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Public | Service health check |
| Auth | `POST` | `/api/auth/register` | Public | Register a new `STUDENT` account |
| Auth | `POST` | `/api/auth/login` | Public | Login and receive JWT |
| Auth | `GET` | `/api/auth/me` | Authenticated | Current user profile & group |
| Students | `GET` | `/api/students/dashboard` | `STUDENT` | Student dashboard metrics & activity |
| Students | `GET` | `/api/students/search?q=` | `STUDENT`, `ADMIN` | Search students by name/email/ID |
| Students | `GET` | `/api/students` | `ADMIN` | Paginated student directory |
| Students | `GET` | `/api/students/:id` | `ADMIN`, Self | Student details & assignment status |
| Groups | `POST` | `/api/groups` | `STUDENT` | Create a group (creator = `LEADER`) |
| Groups | `GET` | `/api/groups/my-group` | `STUDENT` | Current user's group & activity |
| Groups | `GET` | `/api/groups` | `ADMIN` | Paginated list of all groups |
| Groups | `GET` | `/api/groups/:id` | `ADMIN`, Member | Group details & members |
| Groups | `POST` | `/api/groups/:id/members` | `LEADER` | Add available student by email/ID |
| Groups | `DELETE` | `/api/groups/:id/members/:userId` | `LEADER`, `ADMIN` | Remove member from group |
| Assignments | `GET` | `/api/assignments` | Authenticated | List (filtered/sorted/searched) |
| Assignments | `GET` | `/api/assignments/:id` | Authenticated | Assignment details (targeted check) |
| Assignments | `POST` | `/api/assignments` | `ADMIN` | Create & target assignment |
| Assignments | `PUT` | `/api/assignments/:id` | `ADMIN` | Update assignment (keeps submissions) |
| Assignments | `DELETE` | `/api/assignments/:id` | `ADMIN` | Delete assignment & cascade targets |
| Courses | `GET` | `/api/courses` | Authenticated | Enrolled courses (Student) or taught courses (Professor) |
| Courses | `POST` | `/api/courses` | `ADMIN` | Create a new course |
| Courses | `GET` | `/api/courses/:id` | Authenticated | Course details & professor info |
| Courses | `GET` | `/api/courses/:id/assignments` | Authenticated | Course assignments & submission progress |
| Courses | `POST` | `/api/courses/:id/enroll` | `ADMIN` | Enroll a student in a course |
| Submissions | `POST` | `/api/submissions` | `STUDENT` | Submit individual or group assignment |
| Submissions | `POST` | `/api/submissions/confirm` | `LEADER` | Two-step confirmed group submission (backward compatible) |
| Submissions | `GET` | `/api/submissions/:id` | Authenticated | Get submission details (authorized) |
| Submissions | `PUT` | `/api/submissions/:id/acknowledge` | `STUDENT` | Acknowledge submission (group leader only for group assignments) |
| Submissions | `GET` | `/api/submissions/my-group` | `STUDENT` | Group & individual submission history |
| Submissions | `GET` | `/api/submissions` | `ADMIN` | All submissions (paginated) |
| Submissions | `GET` | `/api/submissions/assignment/:assignmentId` | `ADMIN` | Submissions for one assignment |
| Admin | `GET` | `/api/admin/dashboard` | `ADMIN` | Summary stats & recent activity |
| Admin | `GET` | `/api/admin/analytics` | `ADMIN` | Recharts analytics datasets |
| Admin | `GET` | `/api/admin/assignments/:id/progress` | `ADMIN` | Group-by-group monitoring |
| Admin | `GET` | `/api/admin/groups` | `ADMIN` | Full groups & completion overview |
| Admin | `GET` | `/api/admin/students` | `ADMIN` | Students overview with stats |

---

## Environment Variables

### Backend (`backend/.env`)
```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://groupsync:groupsync_dev_password@localhost:5432/groupsync?schema=public
JWT_SECRET=change_this_to_a_long_random_secret_string_at_least_32_characters
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
DEMO_PASSWORD=Demo@12345
ADMIN_EMAIL=admin@groupsync.demo
ADMIN_NAME=Dr. Evelyn Carter
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Local Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 14+ (or Docker Desktop)

### 1. Backend
```bash
cd backend
cp .env.example .env
# Update DATABASE_URL and JWT_SECRET in .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Docker Setup

To spin up PostgreSQL, the Express backend (with automatic migrations + seed), and the Nginx-served React frontend in one command:

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`
- PostgreSQL: `localhost:5432`

---

## Demo Credentials

Generated idempotently by `backend/prisma/seed.js` (never use in production):

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Professor / Admin** | `admin@groupsync.demo` | `Demo@12345` | Full admin dashboard & analytics |
| **Student (Leader)** | `student1@groupsync.demo` | `Demo@12345` | Leader of *Alpha Innovators* |
| **Student (Member)** | `student2@groupsync.demo` | `Demo@12345` | Member of *Alpha Innovators* |
| **Student (Leader)** | `student4@groupsync.demo` | `Demo@12345` | Leader of *Beta Systems* |
| **Student (Ungrouped)** | `student9@groupsync.demo` | `Demo@12345` | Available to add to a group or create one |

The seed script creates **1 admin**, **10 students**, **3 groups**, **5 targeted/global assignments**, mixed **submitted/pending/overdue** records, and realistic activity logs.

---

## Testing

Run the backend Jest + Supertest suite covering authentication, RBAC, validation, group membership constraints, and two-step submission rules:

```bash
cd backend
npm test
```

Verify the frontend production build:

```bash
cd frontend
npm run build
```

---

## Deployment Guide

### 1. Database (Managed PostgreSQL)
Provision a PostgreSQL database on **Render**, **Neon**, or **Supabase** and copy its connection string (`DATABASE_URL`).

### 2. Backend (Render)
- Create a new **Web Service** pointing to `groupsync/backend`.
- **Build Command**: `npm install && npx prisma generate`
- **Start Command**: `npx prisma migrate deploy && npm start` (run `node prisma/seed.js` once manually if you want demo data).
- Configure env vars: `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL` (your Vercel URL), `PORT=5000`.
- Verify `https://<your-render-url>/api/health`.

### 3. Frontend (Vercel)
- Import the repo into Vercel with **Root Directory** set to `frontend`.
- Framework preset: **Vite** (`npm run build`, output `dist`).
- `vercel.json` is pre-configured with SPA rewrites so direct route refreshes work cleanly.
- Set env var: `VITE_API_URL=https://<your-render-url>/api`.

---

## Security Considerations

- Passwords hashed with **bcrypt** (12 salt rounds); `passwordHash` is never selected or returned in API responses.
- Public registration strictly forces `role: 'STUDENT'` and ignores any client-supplied role field.
- JWT authentication with expiration handling and secure frontend `401` session cleanup.
- Strict CORS origin allowlist in production, `helmet` security headers, and `express-rate-limit` on auth and API endpoints.
- All request bodies validated with **Zod**, including URL protocol verification (`http:`/`https:` only) to block `javascript:` links.
- Atomic Prisma `$transaction` blocks and database-level unique constraints prevent race conditions on group membership and duplicate submissions.

---

## Screenshots

To add screenshots after running the app locally:
1. Create a `docs/screenshots/` folder.
2. Capture and save:
   - `login.png` — Sign-in page
   - `student-dashboard.png` — Student dashboard overview
   - `submission-verification.png` — Two-step confirmation modal
   - `admin-dashboard.png` — Professor dashboard & Recharts analytics
   - `assignment-monitoring.png` — Group-wise submission monitoring table
3. Reference them here with `![Caption](docs/screenshots/<file>.png)`.

---

## Future Improvements

- Real email notifications and deadline reminders via SMTP/Resend.
- Leader transfer and group deletion workflows with audit trail.
- CSV/PDF export for professor submission reports.
- Refresh token rotation with HttpOnly cookies for enhanced XSS defense.
- End-to-end Playwright tests against an ephemeral PostgreSQL container in CI.
