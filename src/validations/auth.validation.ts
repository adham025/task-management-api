import { z } from 'zod';

/**
 * Register schema. Critically, it does NOT accept a `role` field — `.strict()`
 * rejects any unknown key, so a client cannot smuggle `role: "admin"` through
 * registration. Every new account becomes a `member` (set in auth.service).
 * This closes off privilege escalation at the validation boundary.
 */
export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'name must be at least 2 characters').max(120),
    email: z.string().trim().toLowerCase().email('a valid email is required').max(255),
    password: z
      .string()
      .min(8, 'password must be at least 8 characters')
      .max(72, 'password must be at most 72 characters'), // bcrypt's 72-byte limit
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('a valid email is required'),
    password: z.string().min(1, 'password is required'),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
