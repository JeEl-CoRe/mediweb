import { z } from "zod";
import { BED_CATEGORY_TYPES } from "@/lib/beds";

export const upsertBedCategorySchema = z
  .object({
    type: z.enum(BED_CATEGORY_TYPES),
    ward: z.string().trim().max(80).optional().or(z.literal("")),
    totalCount: z.coerce
      .number()
      .int("Total bed count must be a whole number")
      .min(0, "Total bed count cannot be negative")
      .max(5000, "Total bed count cannot exceed 5,000 per category"),
    occupiedCount: z.coerce
      .number()
      .int("Occupied bed count must be a whole number")
      .min(0, "Occupied count cannot be negative")
      .max(5000, "Occupied count exceeds maximum allowed"),
    maintenanceCount: z.coerce
      .number()
      .int("Maintenance bed count must be a whole number")
      .min(0, "Maintenance count cannot be negative")
      .max(5000, "Maintenance count exceeds maximum allowed"),
    pricePerDay: z.coerce
      .number()
      .int("Bed price must be a whole number")
      .min(0, "Bed price cannot be negative")
      .max(500000, "Bed price exceeds maximum allowed"),
  })
  .superRefine((data, ctx) => {
    if (data.occupiedCount + data.maintenanceCount > data.totalCount) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["totalCount"],
        message:
          "Occupied + Maintenance beds cannot exceed Total beds for this category.",
      });
    }
  });

export const updateBedPriceSchema = z
  .object({
    pricePerDay: z.coerce
      .number()
      .int("Bed price must be a whole number")
      .min(0, "Bed price cannot be negative")
      .max(500000, "Bed price exceeds maximum allowed"),
    totalCount: z.coerce
      .number()
      .int("Total bed count must be a whole number")
      .min(0)
      .max(5000)
      .optional(),
    occupiedCount: z.coerce.number().int().min(0).max(5000).optional(),
    maintenanceCount: z.coerce.number().int().min(0).max(5000).optional(),
    ward: z.string().trim().max(80).optional().or(z.literal("")),
  });

export type UpsertBedCategoryInput = z.infer<typeof upsertBedCategorySchema>;
export type UpdateBedPriceInput = z.infer<typeof updateBedPriceSchema>;
