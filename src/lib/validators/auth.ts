import { z } from "zod";

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your username or email.").max(254),
  password: z.string().min(1, "Password is required.").max(256),
});

export type LoginInput = z.infer<typeof loginSchema>;
