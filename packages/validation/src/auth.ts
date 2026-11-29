import { z } from "zod";

/**
 * Admin login form. The password is only checked for presence here:
 * Supabase Auth decides whether it is correct.
 */
export const loginSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password").max(200),
});

export type LoginInput = z.infer<typeof loginSchema>;
