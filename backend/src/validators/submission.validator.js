const { z } = require('zod');

const confirmSubmissionSchema = z.object({
  assignmentId: z.string({ required_error: 'Assignment ID is required.' }).trim().min(1, 'Assignment ID is required.'),
});

module.exports = { confirmSubmissionSchema };
