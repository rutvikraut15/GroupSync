const { z } = require('zod');

const createCourseSchema = z.object({
  name: z
    .string({ required_error: 'Course name is required.' })
    .trim()
    .min(3, 'Course name must be at least 3 characters.')
    .max(120, 'Course name must be under 120 characters.'),
  code: z
    .string({ required_error: 'Course code is required.' })
    .trim()
    .min(2, 'Course code must be at least 2 characters.')
    .max(20, 'Course code must be under 20 characters.')
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().max(1000).optional().default(''),
});

const enrollStudentSchema = z.object({
  identifier: z.string().trim().min(1, 'Provide student email, student ID, or user ID.').optional(),
  studentId: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional(),
}).refine((data) => Boolean(data.identifier || data.studentId || data.email), {
  message: 'Provide a student email, student ID, or user ID.',
});

module.exports = { createCourseSchema, enrollStudentSchema };
