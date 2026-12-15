-- Add out-of-stock flag on individual prescription medicine items
ALTER TABLE "PrescriptionItem"
  ADD COLUMN "isOutOfStock" BOOLEAN NOT NULL DEFAULT false;
