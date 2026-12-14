import { z } from "zod";

export const createAppointmentSchema = z
  .object({
    type: z.enum(["DOCTOR", "BED"]),
    hospitalId: z.string().trim().min(1, "Hospital ID is required"),
    doctorId: z.string().trim().optional().or(z.literal("")),
    bedId: z.string().trim().optional().or(z.literal("")),
    scheduledAt: z
      .string()
      .trim()
      .min(1, "Preferred date and time is required")
      .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid date/time format"),
    reason: z
      .string()
      .trim()
      .max(300, "Reason must be at most 300 characters")
      .optional()
      .or(z.literal("")),
    notes: z
      .string()
      .trim()
      .max(400, "Notes must be at most 400 characters")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.type === "DOCTOR" && !data.doctorId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["doctorId"],
        message: "Select a doctor for a doctor appointment",
      });
    }
    if (data.type === "BED" && !data.bedId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["bedId"],
        message: "Select a hospital bed for a bed booking",
      });
    }
  });

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
