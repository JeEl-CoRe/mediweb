import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import type { AppRole } from "@/lib/auth/constants";
import { HospitalApprovalStatus, Role } from "@/lib/generated/prisma/client";

export interface ReviewableHospitalItem {
  id: string;
  name: string;
  slug: string;
  phone: string;
  email: string | null;
  description: string | null;
  specialties: string[];
  addressLine: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  isConnected: boolean;
  approvalStatus: "PENDING_REVIEW" | "APPROVED" | "REJECTED";
  submittedByName: string | null;
  submittedByEmail: string | null;
  licenseNumber: string | null;
  reviewNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  hasLicensePhoto: boolean;
  licenseMeta: {
    fileName: string;
    mimeType: string;
    fileSize: number;
  } | null;
  beds: Array<{
    id: string;
    bedNumber: string;
    ward: string | null;
    type: string;
    pricePerDay: number;
    totalCount: number;
    occupiedCount: number;
    maintenanceCount: number;
    status: string;
  }>;
  inviteCodes: Array<{
    id: string;
    role: string;
    code: string;
    usedCount: number;
    maxUses: number;
    isActive: boolean;
  }>;
}

export interface ReviewDecisionResult {
  hospitalId: string;
  hospitalName: string;
  approvalStatus: "APPROVED" | "REJECTED";
  isConnected: boolean;
  licensePhotoPurged: boolean;
  inviteCodes: Array<{
    role: "DOCTOR" | "RECEPTIONIST" | "PHARMACY";
    code: string;
    maxUses: number;
  }>;
}

function generateInviteCode(prefix: string, slug: string): string {
  const tag = slug
    .replace(/[^a-z0-9]/gi, "")
    .slice(0, 6)
    .toUpperCase()
    .padEnd(4, "X");
  const suffix = randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${tag}-${suffix}`;
}

/**
 * Lists hospitals for the Reviewer/Admin consoles without ever selecting heavy `imageData` bytes.
 */
export async function listHospitalsForReview(
  status?: HospitalApprovalStatus
): Promise<ReviewableHospitalItem[]> {
  const rows = await prisma.hospital.findMany({
    where: status ? { approvalStatus: status } : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      licenseDocument: {
        select: {
          fileName: true,
          mimeType: true,
          fileSize: true,
        },
      },
      beds: {
        orderBy: [{ type: "asc" }],
        select: {
          id: true,
          bedNumber: true,
          ward: true,
          type: true,
          pricePerDay: true,
          totalCount: true,
          occupiedCount: true,
          maintenanceCount: true,
          status: true,
        },
      },
      inviteCodes: {
        orderBy: { role: "asc" },
        select: {
          id: true,
          role: true,
          code: true,
          usedCount: true,
          maxUses: true,
          isActive: true,
        },
      },
    },
  });

  return rows.map((h) => ({
    id: h.id,
    name: h.name,
    slug: h.slug,
    phone: h.phone,
    email: h.email,
    description: h.description,
    specialties: h.specialties,
    addressLine: h.addressLine,
    area: h.area,
    city: h.city,
    state: h.state,
    postalCode: h.postalCode,
    latitude: h.latitude,
    longitude: h.longitude,
    isConnected: h.isConnected,
    approvalStatus: h.approvalStatus,
    submittedByName: h.submittedByName,
    submittedByEmail: h.submittedByEmail,
    licenseNumber: h.licenseNumber,
    reviewNotes: h.reviewNotes,
    reviewedAt: h.reviewedAt ? h.reviewedAt.toISOString() : null,
    createdAt: h.createdAt.toISOString(),
    hasLicensePhoto: h.licenseDocument !== null,
    licenseMeta: h.licenseDocument
      ? {
          fileName: h.licenseDocument.fileName,
          mimeType: h.licenseDocument.mimeType,
          fileSize: h.licenseDocument.fileSize,
        }
      : null,
    beds: h.beds,
    inviteCodes: h.inviteCodes,
  }));
}

export async function getHospitalLicenseImage(hospitalId: string): Promise<{
  fileName: string;
  mimeType: string;
  imageData: Uint8Array;
} | null> {
  const doc = await prisma.hospitalLicenseDocument.findUnique({
    where: { hospitalId },
    select: {
      fileName: true,
      mimeType: true,
      imageData: true,
    },
  });

  if (!doc) return null;
  return doc;
}

/**
 * Atomically approves or rejects a pending hospital and ALWAYS hard-deletes its license photo
 * from PostgreSQL in the exact same transaction so binary photos never accumulate in the DB.
 */
export async function decideHospitalApplication(params: {
  hospitalId: string;
  decision: "APPROVE" | "REJECT";
  reviewNotes?: string;
  reviewerId: string;
  reviewerRole: AppRole;
}): Promise<ReviewDecisionResult> {
  return prisma.$transaction(async (tx) => {
    const hospital = await tx.hospital.findUnique({
      where: { id: params.hospitalId },
      select: {
        id: true,
        name: true,
        slug: true,
        approvalStatus: true,
      },
    });

    if (!hospital) {
      throw new Error("HOSPITAL_NOT_FOUND");
    }

    if (hospital.approvalStatus !== HospitalApprovalStatus.PENDING_REVIEW) {
      throw new Error("ALREADY_REVIEWED");
    }

    const isApprove = params.decision === "APPROVE";
    const nextStatus = isApprove
      ? HospitalApprovalStatus.APPROVED
      : HospitalApprovalStatus.REJECTED;

    await tx.hospital.update({
      where: { id: hospital.id },
      data: {
        approvalStatus: nextStatus,
        isConnected: isApprove,
        reviewedById: params.reviewerId,
        reviewedAt: new Date(),
        reviewNotes: params.reviewNotes?.trim() || null,
      },
    });

    const inviteCodes: ReviewDecisionResult["inviteCodes"] = [];

    if (isApprove) {
      const staffRoles: ReadonlyArray<{
        role: "DOCTOR" | "RECEPTIONIST" | "PHARMACY";
        prismaRole: Role;
        prefix: string;
      }> = [
        { role: "DOCTOR", prismaRole: Role.DOCTOR, prefix: "DOC" },
        { role: "RECEPTIONIST", prismaRole: Role.RECEPTIONIST, prefix: "REC" },
        { role: "PHARMACY", prismaRole: Role.PHARMACY, prefix: "PHM" },
      ];

      for (const item of staffRoles) {
        const code = generateInviteCode(item.prefix, hospital.slug);
        const createdCode = await tx.hospitalInviteCode.create({
          data: {
            code,
            hospitalId: hospital.id,
            role: item.prismaRole,
            maxUses: 25,
            usedCount: 0,
            isActive: true,
          },
        });
        inviteCodes.push({
          role: item.role,
          code: createdCode.code,
          maxUses: createdCode.maxUses,
        });
      }
    }

    // Automatically purge the license photo from PostgreSQL on BOTH approve and reject
    const purged = await tx.hospitalLicenseDocument.deleteMany({
      where: { hospitalId: hospital.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.reviewerId,
        actorRole: params.reviewerRole as Role,
        action: isApprove ? "HOSPITAL_APPROVED" : "HOSPITAL_REJECTED",
        entityType: "Hospital",
        entityId: hospital.id,
        metadata: {
          hospitalName: hospital.name,
          licensePhotoPurged: purged.count > 0,
          reviewNotes: params.reviewNotes?.trim() || null,
        },
      },
    });

    return {
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      approvalStatus: isApprove ? "APPROVED" : "REJECTED",
      isConnected: isApprove,
      licensePhotoPurged: purged.count > 0,
      inviteCodes,
    };
  });
}
