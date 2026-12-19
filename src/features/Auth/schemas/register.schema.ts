import { z } from 'zod';

export const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, 'First name must contain at least 2 characters.')
    .max(50, 'First name cannot exceed 50 characters.'),

  lastName: z
    .string()
    .trim()
    .min(2, 'Last name must contain at least 2 characters.')
    .max(50, 'Last name cannot exceed 50 characters.'),

  email: z.email('Please provide a valid email address.').toLowerCase(),

  password: z
    .string()
    .min(8, 'Password must contain at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.'),
});

export type RegisterDto = z.infer<typeof registerSchema>;
