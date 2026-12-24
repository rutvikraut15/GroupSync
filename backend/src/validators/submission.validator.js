const { z } = require('zod');

const confirmSubmissionSchema = z.object({
  assignmentId: z.string({ required_error: 'Assignment ID is required.' }).trim().min(1, 'Assignment ID is required.'),
  submissionContent: z.string().trim().max(2000).optional(),
});

const createSubmissionSchema = z.object({
  assignmentId: z.string({ required_error: 'Assignment ID is required.' }).trim().min(1, 'Assignment ID is required.'),
  submissionContent: z.string().trim().max(2000).optional().default(''),
});

module.exports = { confirmSubmissionSchema, createSubmissionSchema };
