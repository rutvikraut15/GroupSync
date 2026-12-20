const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { sanitizeUser } = require('../utils/helpers');

const signToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const registerStudent = async ({ name, email, studentId, password }) => {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email }, { studentId }],
    },
    select: { email: true, studentId: true },
  });

  if (existingUser) {
    if (existingUser.email === email) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }
    throw new ApiError(409, 'An account with this student ID already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Public registration ALWAYS creates a STUDENT account — never ADMIN.
  const user = await prisma.user.create({
    data: {
      name,
      email,
      studentId,
      passwordHash,
      role: 'STUDENT',
    },
    select: {
      id: true,
      name: true,
      email: true,
      studentId: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  await prisma.activityLog.create({
    data: {
      userId: user.id,
      groupId: null,
      action: 'USER_REGISTERED',
      description: `${user.name} (${user.studentId}) registered a student account.`,
    },
  });

  const token = signToken(user);

  return {
    token,
    user: {
      ...user,
      groupMembership: null,
    },
  };
};

const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      groupMembership: {
        select: {
          id: true,
          groupId: true,
          role: true,
          joinedAt: true,
          group: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken(user);

  return {
    token,
    user: sanitizeUser(user),
  };
};

const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      studentId: true,
      role: true,
      createdAt: true,
      updatedAt: true,
      groupMembership: {
        select: {
          id: true,
          groupId: true,
          role: true,
          joinedAt: true,
          group: {
            select: {
              id: true,
              name: true,
              description: true,
              createdAt: true,
              _count: { select: { members: true } },
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return user;
};

module.exports = { registerStudent, login, getCurrentUser, signToken };
