const adminService = require('../services/admin.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const getDashboard = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminDashboard();
  return sendSuccess(res, 'Admin dashboard loaded successfully.', data, 200);
});

const getAnalytics = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminAnalytics();
  return sendSuccess(res, 'Analytics retrieved successfully.', data, 200);
});

const getAssignmentProgress = asyncHandler(async (req, res) => {
  const data = await adminService.getAssignmentProgress(req.params.id);
  return sendSuccess(res, 'Assignment progress retrieved successfully.', data, 200);
});

const getGroupsOverview = asyncHandler(async (_req, res) => {
  const data = await adminService.getAdminGroupsOverview();
  return sendSuccess(res, 'Groups overview retrieved successfully.', data, 200);
});

const getStudentsOverview = asyncHandler(async (req, res) => {
  const data = await adminService.getAdminStudentsOverview(req.query);
  return sendSuccess(res, 'Students overview retrieved successfully.', data, 200);
});

module.exports = {
  getDashboard,
  getAnalytics,
  getAssignmentProgress,
  getGroupsOverview,
  getStudentsOverview,
};
