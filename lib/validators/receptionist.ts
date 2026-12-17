import { z } from "zod";

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
  notes: z
    .string()
    .trim()
    .max(400, "Notes must be at most 400 characters")
    .optional()
    .or(z.literal("")),
});

export const createManualAppointmentSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, "Patient full name must be at least 2 characters")
    .max(100, "Patient full name must be at most 100 characters"),
  patientPhone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(20, "Phone number is too long")
    .regex(/^[0-9+\-\s()]+$/, "Phone number contains invalid characters"),
  reason: z
    .string()
    .trim()
    .min(2, "Reason for appointment is required")
    .max(300, "Reason must be at most 300 characters"),
  doctorId: z.string().trim().optional().or(z.literal("")),
});

export type UpdateAppointmentStatusInput = z.infer<
  typeof updateAppointmentStatusSchema
>;
export type CreateManualAppointmentInput = z.infer<
  typeof createManualAppointmentSchema
>;
