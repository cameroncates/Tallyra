import { z } from "zod";

export const emailSchema = z
  .string({ error: "Enter your email address." })
  .trim()
  .min(1, { error: "Enter your email address." })
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }));

export const emailSignInSchema = z.object({
  email: emailSchema,
});

export type EmailSignInInput = z.infer<typeof emailSignInSchema>;
