-- CreateEnum
CREATE TYPE "HospitalApprovalStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'REVIEWER';
ALTER TYPE "Role" ADD VALUE 'ADMIN';

-- AlterTable
ALTER TABLE "Hospital" ADD COLUMN     "approvalStatus" "HospitalApprovalStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
ADD COLUMN     "licenseNumber" TEXT,
ADD COLUMN     "reviewNotes" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "submittedByEmail" TEXT,
ADD COLUMN     "submittedByName" TEXT,
ALTER COLUMN "isConnected" SET DEFAULT false;

-- Preserve existing connected hospitals as APPROVED
UPDATE "Hospital" SET "approvalStatus" = 'APPROVED' WHERE "isConnected" = true;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "username" TEXT;

-- CreateTable
CREATE TABLE "HospitalLicenseDocument" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "imageData" BYTEA NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HospitalLicenseDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HospitalLicenseDocument_hospitalId_key" ON "HospitalLicenseDocument"("hospitalId");

-- CreateIndex
CREATE INDEX "Hospital_approvalStatus_idx" ON "Hospital"("approvalStatus");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- AddForeignKey
ALTER TABLE "Hospital" ADD CONSTRAINT "Hospital_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HospitalLicenseDocument" ADD CONSTRAINT "HospitalLicenseDocument_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;
