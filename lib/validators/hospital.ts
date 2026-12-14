import { z } from "zod";

export const bedInputSchema = z.object({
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
    .int("Price must be a whole number")
    .min(0, "Price cannot be negative")
    .max(500000, "Price exceeds maximum allowed"),
});

export const connectHospitalSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Hospital name must be at least 3 characters")
      .max(120, "Hospital name is too long"),
    submittedByName: z
      .string()
      .trim()
      .min(2, "Lead doctor / applicant name is required")
      .max(100, "Applicant name is too long"),
    submittedByEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid applicant email address")
      .max(254),
    licenseNumber: z
      .string()
      .trim()
      .min(4, "Medical / hospital registration license number is required")
      .max(80, "License number is too long"),
    phone: z
      .string()
      .trim()
      .min(7, "Enter a valid hospital phone number")
      .max(30, "Phone number is too long"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid contact email")
      .optional()
      .or(z.literal("")),
    description: z
      .string()
      .trim()
      .max(500, "Description must be at most 500 characters")
      .optional()
      .or(z.literal("")),
    specialties: z
      .array(z.string().trim().min(2).max(60))
      .min(1, "Add at least one medical specialty")
      .max(15, "Too many specialties"),
    addressLine: z
      .string()
      .trim()
      .min(3, "Street / building address is required")
      .max(160),
    area: z.string().trim().min(2, "Area / locality is required").max(100),
    city: z.string().trim().min(2, "City is required").max(80),
    state: z.string().trim().min(2, "State is required").max(80),
    postalCode: z
      .string()
      .trim()
      .min(3, "Postal / PIN code is required")
      .max(20),
    latitude: z
      .union([z.coerce.number().min(-90).max(90), z.literal(""), z.null()])
      .optional()
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined)),
    longitude: z
      .union([z.coerce.number().min(-180).max(180), z.literal(""), z.null()])
      .optional()
      .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined)),
    beds: z
      .array(bedInputSchema)
      .min(1, "Add at least one bed entry")
      .max(50, "You can add up to 50 initial beds"),
  })
  .superRefine((data, ctx) => {
    const hasLat = data.latitude !== undefined;
    const hasLng = data.longitude !== undefined;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["latitude"],
        message: "Provide both latitude and longitude when entering coordinates manually",
      });
    }

    const seenBeds = new Set<string>();
    for (let i = 0; i < data.beds.length; i++) {
      const code = data.beds[i].bedNumber;
      if (seenBeds.has(code)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["beds", i, "bedNumber"],
          message: `Duplicate bed number "${code}"`,
        });
      }
      seenBeds.add(code);
    }
  });

export type ConnectHospitalInput = z.infer<typeof connectHospitalSchema>;
