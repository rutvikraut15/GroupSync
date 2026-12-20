const submissionService = require('../services/submission.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const confirmSubmission = asyncHandler(async (req, res) => {
  const submission = await submissionService.confirmSubmission(req.body.assignmentId, req.user);
  return sendSuccess(res, 'Assignment submission confirmed for your group.', submission, 201);
});

const listSubmissions = asyncHandler(async (req, res) => {
  const { submissions, meta } = await submissionService.listAllSubmissions(req.query);
  return sendSuccess(res, 'Submissions retrieved successfully.', submissions, 200, meta);
});

const getMyGroupSubmissions = asyncHandler(async (req, res) => {
  const data = await submissionService.getMyGroupSubmissions(req.user.id);
  return sendSuccess(res, 'Group submission history retrieved successfully.', data, 200);
});

const getSubmissionsByAssignment = asyncHandler(async (req, res) => {
  const data = await submissionService.getSubmissionsByAssignment(req.params.assignmentId);
  return sendSuccess(res, 'Assignment submissions retrieved successfully.', data, 200);
});

module.exports = {
  confirmSubmission,
  listSubmissions,
  getMyGroupSubmissions,
  getSubmissionsByAssignment,
};
