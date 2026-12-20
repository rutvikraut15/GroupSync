const assignmentService = require('../services/assignment.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const createAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.createAssignment(req.body, req.user);
  return sendSuccess(res, 'Assignment created successfully.', assignment, 201);
});

const listAssignments = asyncHandler(async (req, res) => {
  const { assignments, meta } = await assignmentService.listAssignments(req.query, req.user);
  return sendSuccess(res, 'Assignments retrieved successfully.', assignments, 200, meta);
});

const getAssignmentById = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.getAssignmentById(req.params.id, req.user);
  return sendSuccess(res, 'Assignment retrieved successfully.', assignment, 200);
});

const updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await assignmentService.updateAssignment(req.params.id, req.body, req.user);
  return sendSuccess(res, 'Assignment updated successfully.', assignment, 200);
});

const deleteAssignment = asyncHandler(async (req, res) => {
  const result = await assignmentService.deleteAssignment(req.params.id, req.user);
  return sendSuccess(res, 'Assignment deleted successfully.', result, 200);
});

module.exports = {
  createAssignment,
  listAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
};
