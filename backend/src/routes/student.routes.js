const express = require('express');
const studentController = require('../controllers/student.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', authorize('STUDENT'), studentController.getDashboard);
router.get('/search', authorize('STUDENT', 'ADMIN'), studentController.searchStudents);
router.get('/', authorize('ADMIN'), studentController.listStudents);
router.get('/:id', authorize('ADMIN', 'STUDENT'), studentController.getStudentById);

module.exports = router;
