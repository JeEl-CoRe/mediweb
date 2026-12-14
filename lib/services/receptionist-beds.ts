import {
  BED_CATEGORIES,
  BED_CATEGORY_MAP,
  computeAvailableBedCount,
  deriveBedCategoryStatus,
  type BedCategoryType,
} from "@/lib/beds";
import { prisma } from "@/lib/db";
import type {
  UpdateBedPriceInput,
  UpsertBedCategoryInput,
} from "@/lib/validators/bed";
import { BedStatus, BedType, Role } from "@/lib/generated/prisma/client";

export interface ReceptionistBedCategoryItem {
  id: string | null;
  type: BedCategoryType;
  label: string;
  ward: string;
  pricePerDay: number;
  totalCount: number;
  occupiedCount: number;
  maintenanceCount: number;
  availableCount: number;
  status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
  updatedAt: string | null;
}

export async function listHospitalBedCategories(
  hospitalId: string
): Promise<ReceptionistBedCategoryItem[]> {
  const rows = await prisma.bed.findMany({
    where: { hospitalId },
  });

  const byType = new Map(rows.map((r) => [r.type, r]));

  return BED_CATEGORIES.map((meta) => {
    const existing = byType.get(meta.type as BedType);
    if (!existing) {
      return {
        id: null,
        type: meta.type,
        label: meta.label,
        ward: meta.defaultWard,
        pricePerDay: meta.defaultPricePerDay,
        totalCount: 0,
        occupiedCount: 0,
        maintenanceCount: 0,
        availableCount: 0,
        status: "OCCUPIED",
        updatedAt: null,
      };
    }

    const availableCount = computeAvailableBedCount(existing);
    return {
      id: existing.id,
      type: existing.type as BedCategoryType,
      label: meta.label,
      ward: existing.ward ?? meta.defaultWard,
      pricePerDay: existing.pricePerDay,
      totalCount: existing.totalCount,
      occupiedCount: existing.occupiedCount,
      maintenanceCount: existing.maintenanceCount,
      availableCount,
      status: deriveBedCategoryStatus(existing),
      updatedAt: existing.updatedAt.toISOString(),
    };
  });
}

export async function upsertHospitalBedCategory(params: {
  hospitalId: string;
  receptionistUserId: string;
  input: UpsertBedCategoryInput;
}): Promise<ReceptionistBedCategoryItem> {
  const meta = BED_CATEGORY_MAP[params.input.type];
  const wardName = params.input.ward?.trim() || meta.defaultWard;
  const derivedStatus = deriveBedCategoryStatus(params.input) as BedStatus;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.bed.findUnique({
      where: {
        hospitalId_type: {
          hospitalId: params.hospitalId,
          type: params.input.type as BedType,
        },
      },
    });

    const saved = existing
      ? await tx.bed.update({
          where: { id: existing.id },
          data: {
            ward: wardName,
            pricePerDay: params.input.pricePerDay,
            totalCount: params.input.totalCount,
            occupiedCount: params.input.occupiedCount,
            maintenanceCount: params.input.maintenanceCount,
            status: derivedStatus,
          },
        })
      : await tx.bed.create({
          data: {
            hospitalId: params.hospitalId,
            bedNumber: params.input.type,
            ward: wardName,
            type: params.input.type as BedType,
            pricePerDay: params.input.pricePerDay,
            totalCount: params.input.totalCount,
            occupiedCount: params.input.occupiedCount,
            maintenanceCount: params.input.maintenanceCount,
            status: derivedStatus,
          },
        });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: existing ? "BED_CATEGORY_UPDATED" : "BED_CATEGORY_CREATED",
        entityType: "Bed",
        entityId: saved.id,
        metadata: {
          hospitalId: params.hospitalId,
          type: saved.type,
          previousTotal: existing?.totalCount ?? 0,
          newTotal: saved.totalCount,
          occupiedCount: saved.occupiedCount,
          maintenanceCount: saved.maintenanceCount,
          availableCount: computeAvailableBedCount(saved),
          previousPricePerDay: existing?.pricePerDay ?? null,
          newPricePerDay: saved.pricePerDay,
        },
      },
    });

    return {
      id: saved.id,
      type: saved.type as BedCategoryType,
      label: meta.label,
      ward: saved.ward ?? meta.defaultWard,
      pricePerDay: saved.pricePerDay,
      totalCount: saved.totalCount,
      occupiedCount: saved.occupiedCount,
      maintenanceCount: saved.maintenanceCount,
      availableCount: computeAvailableBedCount(saved),
      status: deriveBedCategoryStatus(saved),
      updatedAt: saved.updatedAt.toISOString(),
    };
  });
}

export async function updateHospitalBedById(params: {
  bedId: string;
  hospitalId: string;
  receptionistUserId: string;
  input: UpdateBedPriceInput;
}): Promise<ReceptionistBedCategoryItem> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.bed.findFirst({
      where: {
        id: params.bedId,
        hospitalId: params.hospitalId,
      },
    });

    if (!existing) {
      throw new Error("BED_NOT_FOUND");
    }

    const totalCount = params.input.totalCount ?? existing.totalCount;
    const occupiedCount = params.input.occupiedCount ?? existing.occupiedCount;
    const maintenanceCount =
      params.input.maintenanceCount ?? existing.maintenanceCount;

    if (occupiedCount + maintenanceCount > totalCount) {
      throw new Error("INVALID_BED_COUNTS");
    }

    const meta = BED_CATEGORY_MAP[existing.type as BedCategoryType];
    const derivedStatus = deriveBedCategoryStatus({
      totalCount,
      occupiedCount,
      maintenanceCount,
    }) as BedStatus;

    const updated = await tx.bed.update({
      where: { id: existing.id },
      data: {
        pricePerDay: params.input.pricePerDay,
        totalCount,
        occupiedCount,
        maintenanceCount,
        ward:
          params.input.ward !== undefined
            ? params.input.ward.trim() || meta.defaultWard
            : existing.ward,
        status: derivedStatus,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: "BED_CATEGORY_UPDATED",
        entityType: "Bed",
        entityId: updated.id,
        metadata: {
          hospitalId: params.hospitalId,
          type: updated.type,
          totalCount: updated.totalCount,
          occupiedCount: updated.occupiedCount,
          maintenanceCount: updated.maintenanceCount,
          pricePerDay: updated.pricePerDay,
        },
      },
    });

    return {
      id: updated.id,
      type: updated.type as BedCategoryType,
      label: meta.label,
      ward: updated.ward ?? meta.defaultWard,
      pricePerDay: updated.pricePerDay,
      totalCount: updated.totalCount,
      occupiedCount: updated.occupiedCount,
      maintenanceCount: updated.maintenanceCount,
      availableCount: computeAvailableBedCount(updated),
      status: deriveBedCategoryStatus(updated),
      updatedAt: updated.updatedAt.toISOString(),
    };
  });
}
