import { prisma } from "@/lib/db";
import type {
  CreateDoctorBedInput as CreateBedInput,
  UpdateBedPriceInput,
} from "@/lib/validators/bed";
import { BedStatus, Prisma, Role } from "@/lib/generated/prisma/client";

export interface ReceptionistBedItem {
  id: string;
  bedNumber: string;
  ward: string | null;
  type: "GENERAL" | "SEMI_PRIVATE" | "PRIVATE" | "ICU" | "EMERGENCY";
  pricePerDay: number;
  status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
  updatedAt: string;
}

export async function listHospitalBeds(
  hospitalId: string
): Promise<ReceptionistBedItem[]> {
  const beds = await prisma.bed.findMany({
    where: { hospitalId },
    orderBy: [{ type: "asc" }, { bedNumber: "asc" }],
  });

  return beds.map((b) => ({
    id: b.id,
    bedNumber: b.bedNumber,
    ward: b.ward,
    type: b.type,
    pricePerDay: b.pricePerDay,
    status: b.status,
    updatedAt: b.updatedAt.toISOString(),
  }));
}

export async function updateHospitalBed(params: {
  bedId: string;
  hospitalId: string;
  receptionistUserId: string;
  input: UpdateBedPriceInput;
}): Promise<ReceptionistBedItem> {
  return prisma.$transaction(async (tx) => {
    // Strictly scoped to receptionist's assigned hospitalId (cross-hospital IDOR prevention)
    const existing = await tx.bed.findFirst({
      where: {
        id: params.bedId,
        hospitalId: params.hospitalId,
      },
    });

    if (!existing) {
      throw new Error("BED_NOT_FOUND");
    }

    const updated = await tx.bed.update({
      where: { id: existing.id },
      data: {
        pricePerDay: params.input.pricePerDay,
        ...(params.input.status ? { status: params.input.status } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: "BED_PRICE_UPDATED",
        entityType: "Bed",
        entityId: updated.id,
        metadata: {
          hospitalId: params.hospitalId,
          bedNumber: updated.bedNumber,
          previousPricePerDay: existing.pricePerDay,
          newPricePerDay: updated.pricePerDay,
          previousStatus: existing.status,
          newStatus: updated.status,
        },
      },
    });

    return {
      id: updated.id,
      bedNumber: updated.bedNumber,
      ward: updated.ward,
      type: updated.type,
      pricePerDay: updated.pricePerDay,
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    };
  });
}

export async function createHospitalBed(params: {
  hospitalId: string;
  receptionistUserId: string;
  input: CreateBedInput;
}): Promise<ReceptionistBedItem> {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.bed.create({
        data: {
          hospitalId: params.hospitalId,
          bedNumber: params.input.bedNumber,
          ward: params.input.ward || null,
          type: params.input.type,
          pricePerDay: params.input.pricePerDay,
          status: BedStatus.AVAILABLE,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.receptionistUserId,
          actorRole: Role.RECEPTIONIST,
          action: "BED_CREATED",
          entityType: "Bed",
          entityId: created.id,
          metadata: {
            hospitalId: params.hospitalId,
            bedNumber: created.bedNumber,
            type: created.type,
            pricePerDay: created.pricePerDay,
          },
        },
      });

      return {
        id: created.id,
        bedNumber: created.bedNumber,
        ward: created.ward,
        type: created.type,
        pricePerDay: created.pricePerDay,
        status: created.status,
        updatedAt: created.updatedAt.toISOString(),
      };
    });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error("DUPLICATE_BED_NUMBER");
    }
    throw error;
  }
}
