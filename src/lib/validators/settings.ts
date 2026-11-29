import { z } from "zod";

export const themeIdSchema = z.enum([
  "CRIMSON_PROTOCOL",
  "CYBER_GREEN",
  "ELECTRIC_BLUE",
  "VIOLET_MATRIX",
  "AMBER_TERMINAL",
]);

export const updatePreferencesSchema = z
  .object({
    theme: themeIdSchema.optional(),
    hideBalances: z.boolean().optional(),
  })
  .refine((data) => data.theme !== undefined || data.hideBalances !== undefined, {
    message: "At least one preference must be provided.",
  });

export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
