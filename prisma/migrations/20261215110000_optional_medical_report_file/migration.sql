-- Allow text-first doctor-written medical reports without requiring a file upload
ALTER TABLE "MedicalReport"
  ALTER COLUMN "fileUrl" DROP NOT NULL;
