const { z } = require('zod');

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be under 100 characters.'),
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.')
    .max(150),
  studentId: z
    .string({ required_error: 'Student ID is required.' })
    .trim()
    .min(3, 'Student ID must be at least 3 characters.')
    .max(30, 'Student ID must be under 30 characters.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Student ID can only contain letters, numbers, hyphens, and underscores.')
    .transform((val) => val.toUpperCase()),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required.' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.'),
  password: z.string({ required_error: 'Password is required.' }).min(1, 'Password is required.'),
});

module.exports = { registerSchema, loginSchema };
