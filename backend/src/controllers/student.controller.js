const studentService = require('../services/student.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const listStudents = asyncHandler(async (req, res) => {
  const { students, meta } = await studentService.listStudents(req.query);
  return sendSuccess(res, 'Students retrieved successfully.', students, 200, meta);
});

const searchStudents = asyncHandler(async (req, res) => {
  const results = await studentService.searchAvailableStudents(req.query, req.user.id);
  return sendSuccess(res, 'Search results retrieved.', results, 200);
});

const getStudentById = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentById(req.params.id, req.user);
  return sendSuccess(res, 'Student details retrieved successfully.', student, 200);
});

const getDashboard = asyncHandler(async (req, res) => {
  const dashboard = await studentService.getStudentDashboard(req.user.id);
  return sendSuccess(res, 'Student dashboard loaded successfully.', dashboard, 200);
});

module.exports = { listStudents, searchStudents, getStudentById, getDashboard };
