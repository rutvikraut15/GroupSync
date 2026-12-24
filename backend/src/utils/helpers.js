const sanitizeUser = (user) => {
  if (!user) return null;
  const { passwordHash, ...safeUser } = user;
  return safeUser;
};

const parsePagination = (query, defaultLimit = 20, maxLimit = 100) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

const buildPaginationMeta = (total, page, limit) => ({
  total,
  page,
  limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const getAssignmentStatusForGroup = (assignment, submission) => {
  if (submission) {
    if (submission.status === 'ACKNOWLEDGED' || submission.acknowledgedAt) {
      return 'ACKNOWLEDGED';
    }
    return 'SUBMITTED';
  }
  return new Date(assignment.dueDate).getTime() < Date.now() ? 'OVERDUE' : 'PENDING';
};

module.exports = {
  sanitizeUser,
  parsePagination,
  buildPaginationMeta,
  getAssignmentStatusForGroup,
};
