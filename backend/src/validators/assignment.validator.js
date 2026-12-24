const { z } = require('zod');

const safeUrlSchema = z
  .string({ required_error: 'OneDrive submission link is required.' })
  .trim()
  .url('Please provide a valid URL (including https://).')
  .refine((url) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Only http:// and https:// URLs are allowed.');

const createAssignmentSchema = z
  .object({
    title: z
      .string({ required_error: 'Assignment title is required.' })
      .trim()
      .min(3, 'Title must be at least 3 characters.')
      .max(150, 'Title must be under 150 characters.'),
    description: z
      .string({ required_error: 'Description is required.' })
      .trim()
      .min(10, 'Description must be at least 10 characters.')
      .max(3000, 'Description must be under 3000 characters.'),
    dueDate: z
      .string({ required_error: 'Due date is required.' })
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Please provide a valid due date.'),
    oneDriveLink: safeUrlSchema,
    submissionType: z.enum(['GROUP', 'INDIVIDUAL']).optional().default('GROUP'),
    courseId: z.string().trim().min(1).nullable().optional(),
    targetAllStudents: z.boolean().default(true),
    targetGroupIds: z.array(z.string().min(1)).optional().default([]),
  })
  .refine((data) => data.targetAllStudents || (Array.isArray(data.targetGroupIds) && data.targetGroupIds.length > 0), {
    message: 'Select at least one group when not assigning to all students.',
    path: ['targetGroupIds'],
  });

const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(150).optional(),
    description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(3000).optional(),
    dueDate: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Please provide a valid due date.')
      .optional(),
    oneDriveLink: safeUrlSchema.optional(),
    submissionType: z.enum(['GROUP', 'INDIVIDUAL']).optional(),
    courseId: z.string().trim().min(1).nullable().optional(),
    targetAllStudents: z.boolean().optional(),
    targetGroupIds: z.array(z.string().min(1)).optional(),
  })
  .refine(
    (data) => {
      if (data.targetAllStudents === false && data.targetGroupIds !== undefined) {
        return data.targetGroupIds.length > 0;
      }
      return true;
    },
    {
      message: 'Select at least one group when not assigning to all students.',
      path: ['targetGroupIds'],
    }
  );

module.exports = { createAssignmentSchema, updateAssignmentSchema };
