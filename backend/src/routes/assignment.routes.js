const express = require('express');
const assignmentController = require('../controllers/assignment.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createAssignmentSchema, updateAssignmentSchema } = require('../validators/assignment.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('STUDENT', 'ADMIN'), assignmentController.listAssignments);
router.get('/:id', authorize('STUDENT', 'ADMIN'), assignmentController.getAssignmentById);
router.post('/', authorize('ADMIN'), validate(createAssignmentSchema), assignmentController.createAssignment);
router.put('/:id', authorize('ADMIN'), validate(updateAssignmentSchema), assignmentController.updateAssignment);
router.delete('/:id', authorize('ADMIN'), assignmentController.deleteAssignment);

module.exports = router;
