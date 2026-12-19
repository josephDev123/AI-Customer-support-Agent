import { z } from 'zod';

export const SigninSchema = z.object({
  email: z.email(),
  password: z.string(),
});

export type ISigninSchema = z.infer<typeof SigninSchema>;
