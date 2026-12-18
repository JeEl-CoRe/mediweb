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

export const PATIENT_GENDER_OPTIONS = ["Male", "Female", "Other"] as const;
export type PatientGenderOption = (typeof PATIENT_GENDER_OPTIONS)[number];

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
  patientAge: z.coerce
    .number()
    .int("Age must be a whole number")
    .min(0, "Enter a valid age (0–130)")
    .max(130, "Enter a valid age (0–130)"),
  patientGender: z.enum(PATIENT_GENDER_OPTIONS, {
    message: "Select gender (Male, Female, or Other)",
  }),
  reason: z
    .string()
    .trim()
    .min(2, "Reason for appointment is required")
    .max(300, "Reason must be at most 300 characters"),
  doctorId: z.string().trim().optional().or(z.literal("")),
});

export const savePatientVitalsSchema = z.object({
  bp: z
    .string()
    .trim()
    .min(3, "Blood Pressure (BP) is required (e.g. 120/80)")
    .max(20, "Blood Pressure (BP) is too long")
    .refine((val) => /^\d{2,3}\s*\/\s*\d{2,3}$/.test(val), {
      message: "Enter BP in systolic/diastolic format (e.g. 120/80)",
    })
    .transform((val) => {
      const [sysRaw, diaRaw] = val.split("/");
      const sys = Number(sysRaw.trim());
      const dia = Number(diaRaw.trim());
      return `${sys}/${dia}`;
    })
    .refine(
      (val) => {
        const [sys, dia] = val.split("/").map(Number);
        return sys >= 40 && sys <= 300 && dia >= 20 && dia <= 200 && sys > dia;
      },
      {
        message:
          "Enter a realistic BP reading (e.g. 120/80 — systolic must be higher than diastolic)",
      }
    ),
  weightKg: z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return undefined;
      return typeof val === "string" ? Number(val.trim()) : val;
    },
    z
      .number({ message: "Weight (kg) is required" })
      .finite("Enter a valid weight in kg")
      .min(0.5, "Weight must be between 0.5 and 400 kg")
      .max(400, "Weight must be between 0.5 and 400 kg")
      .transform((n) => Math.round(n * 10) / 10)
  ),
  pulse: z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return null;
      return typeof val === "string" ? Number(val.trim()) : val;
    },
    z
      .number({ message: "Pulse must be a whole number (BPM)" })
      .int("Pulse must be a whole number (BPM)")
      .min(20, "Pulse must be between 20 and 260 BPM")
      .max(260, "Pulse must be between 20 and 260 BPM")
      .nullable()
  ),
  sugar: z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return null;
      return typeof val === "string" ? Number(val.trim()) : val;
    },
    z
      .number({ message: "Blood Sugar must be a whole number (mg/dL)" })
      .int("Blood Sugar must be a whole number (mg/dL)")
      .min(20, "Blood Sugar must be between 20 and 900 mg/dL")
      .max(900, "Blood Sugar must be between 20 and 900 mg/dL")
      .nullable()
  ),
});

export type UpdateAppointmentStatusInput = z.infer<
  typeof updateAppointmentStatusSchema
>;
export type CreateManualAppointmentInput = z.infer<
  typeof createManualAppointmentSchema
>;
export type SavePatientVitalsInput = z.infer<typeof savePatientVitalsSchema>;
