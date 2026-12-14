import { z } from "zod";

export const updateBedPriceSchema = z.object({
  pricePerDay: z.coerce
    .number()
    .int("Bed price must be a whole number")
    .min(0, "Bed price cannot be negative")
    .max(500000, "Bed price exceeds maximum allowed"),
  status: z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE"]).optional(),
});

export const createDoctorBedSchema = z.object({
  bedNumber: z
    .string()
    .trim()
    .min(1, "Bed number is required")
    .max(24, "Bed number is too long")
    .transform((v) => v.toUpperCase()),
  ward: z.string().trim().max(80).optional().or(z.literal("")),
  type: z.enum(["GENERAL", "SEMI_PRIVATE", "PRIVATE", "ICU", "EMERGENCY"]),
  pricePerDay: z.coerce
    .number()
    .int("Bed price must be a whole number")
    .min(0, "Bed price cannot be negative")
    .max(500000, "Bed price exceeds maximum allowed"),
});

export type UpdateBedPriceInput = z.infer<typeof updateBedPriceSchema>;
export type CreateDoctorBedInput = z.infer<typeof createDoctorBedSchema>;
