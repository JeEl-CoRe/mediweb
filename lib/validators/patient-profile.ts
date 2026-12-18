import { z } from "zod";
import { PATIENT_GENDER_OPTIONS } from "@/lib/validators/receptionist";

export const BLOOD_GROUP_OPTIONS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export const updatePatientProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name must be at most 100 characters"),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(20, "Phone number is too long")
    .regex(/^[0-9+\-\s()]+$/, "Phone number contains invalid characters"),
  age: z.coerce
    .number()
    .int("Age must be a whole number")
    .min(0, "Enter a valid age (0–130)")
    .max(130, "Enter a valid age (0–130)"),
  gender: z.enum(PATIENT_GENDER_OPTIONS, {
    message: "Select gender (Male, Female, or Other)",
  }),
  bloodGroup: z
    .enum(BLOOD_GROUP_OPTIONS)
    .optional()
    .or(z.literal("")),
  allergies: z
    .string()
    .trim()
    .max(300, "Allergies note must be at most 300 characters")
    .optional()
    .or(z.literal("")),
  emergencyContact: z
    .string()
    .trim()
    .max(120, "Emergency contact must be at most 120 characters")
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(300, "Address must be at most 300 characters")
    .optional()
    .or(z.literal("")),
});

export type UpdatePatientProfileInput = z.infer<
  typeof updatePatientProfileSchema
>;
