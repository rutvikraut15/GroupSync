const courseService = require('../services/course.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const listCourses = asyncHandler(async (req, res) => {
  const courses = await courseService.getCoursesForUser(req.user);
  return sendSuccess(res, 'Courses retrieved successfully.', courses, 200);
});

const getCourseById = asyncHandler(async (req, res) => {
  const course = await courseService.getCourseById(req.params.id, req.user);
  return sendSuccess(res, 'Course details retrieved.', course, 200);
});

const getCourseAssignments = asyncHandler(async (req, res) => {
  const data = await courseService.getCourseAssignments(req.params.id, req.user);
  return sendSuccess(res, 'Course assignments retrieved.', data, 200);
});

const createCourse = asyncHandler(async (req, res) => {
  const course = await courseService.createCourse(req.body, req.user);
  return sendSuccess(res, 'Course created successfully.', course, 201);
});

const enrollStudent = asyncHandler(async (req, res) => {
  const enrollment = await courseService.enrollStudent(req.params.id, req.body, req.user);
  return sendSuccess(res, 'Student enrolled in course.', enrollment, 201);
});

module.exports = {
  listCourses,
  getCourseById,
  getCourseAssignments,
  createCourse,
  enrollStudent,
};
