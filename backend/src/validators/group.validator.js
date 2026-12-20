const { z } = require('zod');

const createGroupSchema = z.object({
  name: z
    .string({ required_error: 'Group name is required.' })
    .trim()
    .min(2, 'Group name must be at least 2 characters.')
    .max(80, 'Group name must be under 80 characters.'),
  description: z
    .string()
    .trim()
    .max(500, 'Description must be under 500 characters.')
    .optional()
    .default(''),
});

const addMemberSchema = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address.').optional(),
    studentId: z.string().trim().min(3).max(30).optional(),
  })
  .refine((data) => data.identifier || data.email || data.studentId, {
    message: 'Please provide a student email or student ID.',
  });

module.exports = { createGroupSchema, addMemberSchema };
