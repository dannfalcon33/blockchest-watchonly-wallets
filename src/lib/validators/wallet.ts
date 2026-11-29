import { z } from "zod";
import { validateWalletAddress } from "@/lib/validators/wallet-address";

export const networkCodeSchema = z.enum(["BTC", "ETH", "SOL", "BNB"]);

export const walletCategorySchema = z.enum([
  "COLD_STORAGE",
  "TRADING",
  "SAVINGS",
  "VAULT",
  "OTHER",
]);

export const createWalletSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Wallet label must be at least 2 characters.")
      .max(64, "Wallet label cannot exceed 64 characters."),
    network: networkCodeSchema,
    address: z.string().trim().min(10, "Public address is too short.").max(128),
    category: walletCategorySchema.default("COLD_STORAGE"),
    notes: z
      .string()
      .trim()
      .max(280, "Notes cannot exceed 280 characters.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .optional(),
  })
  .superRefine((data, ctx) => {
    const check = validateWalletAddress(data.network, data.address);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["address"],
        message: check.error ?? "Invalid public address for selected network.",
      });
    }
  });

export const updateWalletSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Wallet label must be at least 2 characters.")
      .max(64, "Wallet label cannot exceed 64 characters.")
      .optional(),
    category: walletCategorySchema.optional(),
    notes: z
      .string()
      .trim()
      .max(280, "Notes cannot exceed 280 characters.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .optional(),
    archived: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.label !== undefined ||
      data.category !== undefined ||
      data.notes !== undefined ||
      data.archived !== undefined,
    { message: "Provide at least one field to update." },
  );

export type CreateWalletInput = z.infer<typeof createWalletSchema>;
export type UpdateWalletInput = z.infer<typeof updateWalletSchema>;
