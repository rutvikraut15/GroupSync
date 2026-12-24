const express = require('express');
const submissionController = require('../controllers/submission.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { confirmSubmissionSchema, createSubmissionSchema } = require('../validators/submission.validator');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorize('STUDENT'),
  validate(createSubmissionSchema),
  submissionController.createSubmission
);
router.post(
  '/confirm',
  authorize('STUDENT'),
  validate(confirmSubmissionSchema),
  submissionController.confirmSubmission
);
router.get('/my-group', authorize('STUDENT'), submissionController.getMyGroupSubmissions);
router.get('/assignment/:assignmentId', authorize('ADMIN'), submissionController.getSubmissionsByAssignment);
router.put('/:id/acknowledge', authorize('STUDENT'), submissionController.acknowledgeSubmission);
router.get('/:id', submissionController.getSubmissionById);
router.get('/', authorize('ADMIN'), submissionController.listSubmissions);

module.exports = router;
