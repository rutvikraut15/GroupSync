const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/helpers');

const groupIncludeDetails = {
  createdBy: {
    select: { id: true, name: true, email: true, studentId: true },
  },
  members: {
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    include: {
      user: {
        select: { id: true, name: true, email: true, studentId: true },
      },
    },
  },
  _count: {
    select: { members: true, submissions: true },
  },
};

const createGroup = async ({ name, description }, user) => {
  // Check existing membership before transaction for a clean message
  const existingMembership = await prisma.groupMember.findUnique({
    where: { userId: user.id },
    include: { group: { select: { name: true } } },
  });

  if (existingMembership) {
    throw new ApiError(
      409,
      `You already belong to "${existingMembership.group.name}". A student cannot belong to multiple groups.`
    );
  }

  // Atomic transaction: create group + assign creator as LEADER + write activity log
  const group = await prisma.$transaction(async (tx) => {
    const createdGroup = await tx.group.create({
      data: {
        name,
        description: description || null,
        createdById: user.id,
        members: {
          create: {
            userId: user.id,
            role: 'LEADER',
          },
        },
      },
      include: groupIncludeDetails,
    });

    await tx.activityLog.create({
      data: {
        userId: user.id,
        groupId: createdGroup.id,
        action: 'GROUP_CREATED',
        description: `${user.name} created the group "${createdGroup.name}".`,
      },
    });

    return createdGroup;
  });

  return group;
};

const getMyGroup = async (userId) => {
  const membership = await prisma.groupMember.findUnique({
    where: { userId },
    include: {
      group: {
        include: {
          ...groupIncludeDetails,
          activityLogs: {
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: {
              user: { select: { id: true, name: true, role: true } },
            },
          },
        },
      },
    },
  });

  if (!membership) {
    return null;
  }

  return {
    ...membership.group,
    myRole: membership.role,
  };
};

const listGroups = async (query) => {
  const { page, limit, skip } = parsePagination(query);
  const search = (query.search || '').trim();

  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};

  const [groups, total] = await Promise.all([
    prisma.group.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: groupIncludeDetails,
    }),
    prisma.group.count({ where }),
  ]);

  return {
    groups,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const getGroupById = async (groupId, requester) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      ...groupIncludeDetails,
      submissions: {
        orderBy: { confirmedAt: 'desc' },
        include: {
          assignment: { select: { id: true, title: true, dueDate: true } },
          confirmedBy: { select: { id: true, name: true, studentId: true } },
        },
      },
      activityLogs: {
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          user: { select: { id: true, name: true, role: true } },
        },
      },
    },
  });

  if (!group) {
    throw new ApiError(404, 'Group not found.');
  }

  if (requester.role === 'STUDENT') {
    const isMember = group.members.some((m) => m.userId === requester.id);
    if (!isMember) {
      throw new ApiError(403, 'You can only view details of your own group.');
    }
  }

  return group;
};

const addMemberToGroup = async (groupId, payload, requester) => {
  const rawIdentifier = (payload.identifier || payload.email || payload.studentId || '').trim();
  if (!rawIdentifier) {
    throw new ApiError(400, 'Please provide a student email or student ID.');
  }

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: { select: { userId: true, role: true } },
    },
  });

  if (!group) {
    throw new ApiError(404, 'Group not found.');
  }

  // Only the group's LEADER may manage group membership
  const leaderMembership = group.members.find((m) => m.userId === requester.id && m.role === 'LEADER');
  if (!leaderMembership) {
    throw new ApiError(403, 'Only the group leader can add members to this group.');
  }

  const normalizedEmail = rawIdentifier.toLowerCase();
  const normalizedStudentId = rawIdentifier.toUpperCase();

  const targetStudent = await prisma.user.findFirst({
    where: {
      role: 'STUDENT',
      OR: [{ email: normalizedEmail }, { studentId: normalizedStudentId }],
    },
    include: {
      groupMembership: {
        include: { group: { select: { id: true, name: true } } },
      },
    },
  });

  if (!targetStudent) {
    throw new ApiError(404, 'No student found with that email address or student ID.');
  }

  if (targetStudent.groupMembership) {
    if (targetStudent.groupMembership.groupId === groupId) {
      throw new ApiError(409, `${targetStudent.name} is already a member of this group.`);
    }
    throw new ApiError(
      409,
      `${targetStudent.name} already belongs to another group ("${targetStudent.groupMembership.group.name}").`
    );
  }

  // Atomic transaction; unique constraint on GroupMember.userId prevents race conditions
  const result = await prisma.$transaction(async (tx) => {
    const member = await tx.groupMember.create({
      data: {
        groupId,
        userId: targetStudent.id,
        role: 'MEMBER',
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, studentId: true },
        },
      },
    });

    await tx.activityLog.create({
      data: {
        userId: requester.id,
        groupId,
        action: 'MEMBER_ADDED',
        description: `${requester.name} added ${targetStudent.name} (${targetStudent.studentId}) to ${group.name}.`,
      },
    });

    return member;
  });

  return result;
};

const removeMemberFromGroup = async (groupId, targetUserId, requester) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, studentId: true } },
        },
      },
    },
  });

  if (!group) {
    throw new ApiError(404, 'Group not found.');
  }

  const requesterMembership = group.members.find((m) => m.userId === requester.id);
  const targetMembership = group.members.find((m) => m.userId === targetUserId);

  if (!targetMembership) {
    throw new ApiError(404, 'The specified student is not a member of this group.');
  }

  // Only group leader can remove other members (and leader cannot remove themselves without deleting/transferring)
  const isLeader = requesterMembership && requesterMembership.role === 'LEADER';
  if (!isLeader && requester.role !== 'ADMIN') {
    throw new ApiError(403, 'Only the group leader can remove members from this group.');
  }

  if (targetMembership.role === 'LEADER') {
    throw new ApiError(400, 'The group leader cannot be removed from the group.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.groupMember.delete({
      where: {
        groupId_userId: {
          groupId,
          userId: targetUserId,
        },
      },
    });

    await tx.activityLog.create({
      data: {
        userId: requester.id,
        groupId,
        action: 'MEMBER_REMOVED',
        description: `${requester.name} removed ${targetMembership.user.name} from ${group.name}.`,
      },
    });
  });

  return { removedUserId: targetUserId };
};

module.exports = {
  createGroup,
  getMyGroup,
  listGroups,
  getGroupById,
  addMemberToGroup,
  removeMemberFromGroup,
};
