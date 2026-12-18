-- Add single-row Patient Vital Signs columns to PatientProfile (updated in-place on revisits)
ALTER TABLE "PatientProfile"
  ADD COLUMN "vitalBp" TEXT,
  ADD COLUMN "vitalPulse" INTEGER,
  ADD COLUMN "vitalWeightKg" DECIMAL(5, 1),
  ADD COLUMN "vitalSugar" INTEGER,
  ADD COLUMN "vitalsRecordedAt" TIMESTAMPTZ(3),
  ADD COLUMN "vitalsAppointmentId" TEXT;

-- Add Vital Signs snapshot columns to MedicalReport so doctor-authored final reports include vitals
ALTER TABLE "MedicalReport"
  ADD COLUMN "vitalBp" TEXT,
  ADD COLUMN "vitalPulse" INTEGER,
  ADD COLUMN "vitalWeightKg" DECIMAL(5, 1),
  ADD COLUMN "vitalSugar" INTEGER;
