import { z } from "zod";

export const completeAppointmentSchema = z.object({
  notes: z
    .string()
    .trim()
    .max(600, "Consultation notes must be at most 600 characters")
    .optional()
    .or(z.literal("")),
});

export const prescriptionItemInputSchema = z.object({
  medicineName: z
    .string()
    .trim()
    .min(2, "Medicine name is required")
    .max(120, "Medicine name is too long"),
  dosage: z
    .string()
    .trim()
    .min(1, "Dosage is required (e.g. 500mg)")
    .max(60, "Dosage is too long"),
  frequency: z
    .string()
    .trim()
    .min(1, "Frequency is required (e.g. Twice daily)")
    .max(80, "Frequency is too long"),
  duration: z
    .string()
    .trim()
    .min(1, "Duration is required (e.g. 5 days)")
    .max(60, "Duration is too long"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(1000, "Quantity exceeds maximum allowed"),
  instructions: z
    .string()
    .trim()
    .max(200, "Instructions must be at most 200 characters")
    .optional()
    .or(z.literal("")),
});

export const createDoctorPrescriptionSchema = z.object({
  patientId: z.string().trim().min(1, "Select a patient"),
  appointmentId: z.string().trim().optional().or(z.literal("")),
  diagnosis: z
    .string()
    .trim()
    .min(3, "Diagnosis must be at least 3 characters")
    .max(300, "Diagnosis must be at most 300 characters"),
  notes: z
    .string()
    .trim()
    .max(800, "Clinical notes must be at most 800 characters")
    .optional()
    .or(z.literal("")),
  items: z
    .array(prescriptionItemInputSchema)
    .min(1, "Add at least one medicine to send to Pharmacy")
    .max(25, "A prescription can contain at most 25 medicines"),
});

export const DOCTOR_REPORT_TYPES = [
  "Consultation Report",
  "Clinical Assessment",
  "Follow-Up Summary",
  "Discharge Summary",
] as const;

export const createDoctorReportSchema = z.object({
  patientId: z.string().trim().min(1, "Select an assigned patient"),
  title: z
    .string()
    .trim()
    .min(3, "Report title must be at least 3 characters")
    .max(160, "Report title is too long"),
  reportType: z.enum(DOCTOR_REPORT_TYPES),
  summary: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters of clinical findings for the patient")
    .max(4000, "Report content must be at most 4,000 characters"),
  recordedAt: z.string().trim().optional().or(z.literal("")),
});

export type CompleteAppointmentInput = z.infer<typeof completeAppointmentSchema>;
export type PrescriptionItemInput = z.infer<typeof prescriptionItemInputSchema>;
export type CreateDoctorPrescriptionInput = z.infer<
  typeof createDoctorPrescriptionSchema
>;
export type CreateDoctorReportInput = z.infer<typeof createDoctorReportSchema>;
