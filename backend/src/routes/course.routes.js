const express = require('express');
const courseController = require('../controllers/course.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createCourseSchema, enrollStudentSchema } = require('../validators/course.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', courseController.listCourses);
router.post('/', authorize('ADMIN'), validate(createCourseSchema), courseController.createCourse);
router.get('/:id', courseController.getCourseById);
router.get('/:id/assignments', courseController.getCourseAssignments);
router.post('/:id/enroll', authorize('ADMIN'), validate(enrollStudentSchema), courseController.enrollStudent);

module.exports = router;
