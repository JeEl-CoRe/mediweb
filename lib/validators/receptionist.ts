import { z } from "zod";

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"]),
  notes: z
    .string()
    .trim()
    .max(400, "Notes must be at most 400 characters")
    .optional()
    .or(z.literal("")),
});

export const uploadRecordSchema = z
  .object({
    recordKind: z.enum(["MEDICAL_REPORT", "PRESCRIPTION"]),
    patientId: z.string().trim().min(1, "Select a patient"),
    appointmentId: z.string().trim().optional().or(z.literal("")),
    // Medical report fields
    title: z.string().trim().max(140).optional().or(z.literal("")),
    reportType: z.string().trim().max(80).optional().or(z.literal("")),
    summary: z.string().trim().max(600).optional().or(z.literal("")),
    recordedAt: z.string().trim().optional().or(z.literal("")),
    // Scanned prescription fields
    diagnosis: z.string().trim().max(240).optional().or(z.literal("")),
    notes: z.string().trim().max(600).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.recordKind === "MEDICAL_REPORT") {
      if (!data.title || data.title.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["title"],
          message: "Report title is required",
        });
      }
      if (!data.reportType || data.reportType.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["reportType"],
          message: "Report type is required (e.g. Lab Report, X-Ray, ECG)",
        });
      }
    }

    if (data.recordKind === "PRESCRIPTION") {
      if (!data.diagnosis || data.diagnosis.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["diagnosis"],
          message: "Diagnosis or prescription title is required",
        });
      }
    }
  });

export type UpdateAppointmentStatusInput = z.infer<
  typeof updateAppointmentStatusSchema
>;
export type UploadRecordInput = z.infer<typeof uploadRecordSchema>;
