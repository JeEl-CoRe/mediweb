import {
  computeAvailableBedCount,
  deriveBedCategoryStatus,
  getBedCategoryLabel,
} from "@/lib/beds";
import { prisma } from "@/lib/db";
import type { UpdateAppointmentStatusInput } from "@/lib/validators/receptionist";
import {
  AppointmentStatus,
  AppointmentType,
  Role,
} from "@/lib/generated/prisma/client";

export interface ReceptionistAppointmentItem {
  id: string;
  appointmentNumber: string;
  type: "DOCTOR" | "BED";
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  scheduledAt: string;
  reason: string | null;
  notes: string | null;
  handledAt: string | null;
  handledByName: string | null;
  createdAt: string;
  patient: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  doctor: {
    id: string;
    name: string;
    specialization: string;
    consultationFee: number;
  } | null;
  bed: {
    id: string;
    bedNumber: string;
    label: string;
    ward: string | null;
    type: string;
    pricePerDay: number;
    totalCount: number;
    occupiedCount: number;
    maintenanceCount: number;
    availableCount: number;
    status: string;
  } | null;
}

export interface StatusUpdateResult {
  id: string;
  appointmentNumber: string;
  status: "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  notes: string | null;
  bedSync: {
    bedId: string;
    bedNumber: string;
    categoryLabel: string;
    newBedStatus: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
    availableCount: number;
    totalCount: number;
    occupiedCount: number;
  } | null;
}

const ALLOWED_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  PENDING: [
    AppointmentStatus.ACCEPTED,
    AppointmentStatus.REJECTED,
    AppointmentStatus.CANCELLED,
  ],
  ACCEPTED: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export async function listHospitalAppointments(
  hospitalId: string
): Promise<ReceptionistAppointmentItem[]> {
  const rows = await prisma.appointment.findMany({
    where: { hospitalId },
    orderBy: [{ createdAt: "desc" }],
    include: {
      patient: { select: { id: true, name: true, email: true, phone: true } },
      handledBy: { select: { name: true } },
      doctor: {
        select: {
          id: true,
          specialization: true,
          consultationFee: true,
          user: { select: { name: true } },
        },
      },
      bed: {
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
    },
  });

  const priority: Record<AppointmentStatus, number> = {
    PENDING: 0,
    ACCEPTED: 1,
    COMPLETED: 2,
    REJECTED: 3,
    CANCELLED: 4,
  };

  rows.sort((a, b) => {
    const pDiff = priority[a.status] - priority[b.status];
    if (pDiff !== 0) return pDiff;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return rows.map((row) => ({
    id: row.id,
    appointmentNumber: row.appointmentNumber,
    type: row.type,
    status: row.status,
    scheduledAt: row.scheduledAt.toISOString(),
    reason: row.reason,
    notes: row.notes,
    handledAt: row.handledAt ? row.handledAt.toISOString() : null,
    handledByName: row.handledBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
    patient: row.patient,
    doctor: row.doctor
      ? {
          id: row.doctor.id,
          name: row.doctor.user.name,
          specialization: row.doctor.specialization,
          consultationFee: row.doctor.consultationFee,
        }
      : null,
    bed: row.bed
      ? {
          id: row.bed.id,
          bedNumber: row.bed.bedNumber,
          label: getBedCategoryLabel(row.bed.type),
          ward: row.bed.ward,
          type: row.bed.type,
          pricePerDay: row.bed.pricePerDay,
          totalCount: row.bed.totalCount,
          occupiedCount: row.bed.occupiedCount,
          maintenanceCount: row.bed.maintenanceCount,
          availableCount: computeAvailableBedCount(row.bed),
          status: deriveBedCategoryStatus(row.bed),
        }
      : null,
  }));
}

export async function updateHospitalAppointmentStatus(params: {
  appointmentId: string;
  hospitalId: string;
  receptionistUserId: string;
  input: UpdateAppointmentStatusInput;
}): Promise<StatusUpdateResult> {
  return prisma.$transaction(async (tx) => {
    // Strictly scoped to receptionist's assigned hospitalId (cross-hospital IDOR prevention)
    const existing = await tx.appointment.findFirst({
      where: {
        id: params.appointmentId,
        hospitalId: params.hospitalId,
      },
      include: {
        bed: {
          select: {
            id: true,
            bedNumber: true,
            type: true,
            totalCount: true,
            occupiedCount: true,
            maintenanceCount: true,
          },
        },
      },
    });

    if (!existing) {
      throw new Error("APPOINTMENT_NOT_FOUND");
    }

    const nextStatus = params.input.status as AppointmentStatus;
    if (!ALLOWED_TRANSITIONS[existing.status].includes(nextStatus)) {
      throw new Error("INVALID_STATUS_TRANSITION");
    }

    let bedSync: StatusUpdateResult["bedSync"] = null;

    // Atomic Category Bed Counter Sync (prevents overbooking & auto-restores on discharge/cancel)
    if (existing.type === AppointmentType.BED && existing.bedId && existing.bed) {
      const categoryLabel = getBedCategoryLabel(existing.bed.type);

      if (nextStatus === AppointmentStatus.ACCEPTED) {
        const updatedCount = await tx.$executeRaw`
          UPDATE "Bed"
          SET "occupiedCount" = "occupiedCount" + 1,
              "status" = CASE
                WHEN ("totalCount" - ("occupiedCount" + 1) - "maintenanceCount") > 0 THEN 'AVAILABLE'::"BedStatus"
                ELSE 'OCCUPIED'::"BedStatus"
              END,
              "updatedAt" = NOW()
          WHERE "id" = ${existing.bedId}
            AND "hospitalId" = ${params.hospitalId}
            AND ("totalCount" - "occupiedCount" - "maintenanceCount") > 0
        `;

        if (updatedCount !== 1) {
          throw new Error("BED_ALREADY_OCCUPIED");
        }

        const refreshedBed = await tx.bed.findUniqueOrThrow({
          where: { id: existing.bedId },
          select: {
            id: true,
            bedNumber: true,
            totalCount: true,
            occupiedCount: true,
            maintenanceCount: true,
          },
        });

        bedSync = {
          bedId: refreshedBed.id,
          bedNumber: refreshedBed.bedNumber,
          categoryLabel,
          newBedStatus: deriveBedCategoryStatus(refreshedBed),
          availableCount: computeAvailableBedCount(refreshedBed),
          totalCount: refreshedBed.totalCount,
          occupiedCount: refreshedBed.occupiedCount,
        };
      } else if (
        existing.status === AppointmentStatus.ACCEPTED &&
        (nextStatus === AppointmentStatus.CANCELLED ||
          nextStatus === AppointmentStatus.COMPLETED)
      ) {
        await tx.$executeRaw`
          UPDATE "Bed"
          SET "occupiedCount" = GREATEST(0, "occupiedCount" - 1),
              "status" = CASE
                WHEN ("totalCount" - GREATEST(0, "occupiedCount" - 1) - "maintenanceCount") > 0 THEN 'AVAILABLE'::"BedStatus"
                WHEN "maintenanceCount" > 0 AND GREATEST(0, "occupiedCount" - 1) = 0 THEN 'MAINTENANCE'::"BedStatus"
                ELSE 'OCCUPIED'::"BedStatus"
              END,
              "updatedAt" = NOW()
          WHERE "id" = ${existing.bedId}
            AND "hospitalId" = ${params.hospitalId}
        `;

        const refreshedBed = await tx.bed.findUniqueOrThrow({
          where: { id: existing.bedId },
          select: {
            id: true,
            bedNumber: true,
            totalCount: true,
            occupiedCount: true,
            maintenanceCount: true,
          },
        });

        bedSync = {
          bedId: refreshedBed.id,
          bedNumber: refreshedBed.bedNumber,
          categoryLabel,
          newBedStatus: deriveBedCategoryStatus(refreshedBed),
          availableCount: computeAvailableBedCount(refreshedBed),
          totalCount: refreshedBed.totalCount,
          occupiedCount: refreshedBed.occupiedCount,
        };
      }
    }

    const updatedNotes =
      params.input.notes !== undefined && params.input.notes !== ""
        ? params.input.notes
        : existing.notes;

    const updated = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        notes: updatedNotes,
        handledById: params.receptionistUserId,
        handledAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: `APPOINTMENT_${nextStatus}`,
        entityType: "Appointment",
        entityId: updated.id,
        metadata: {
          hospitalId: params.hospitalId,
          appointmentNumber: updated.appointmentNumber,
          previousStatus: existing.status,
          newStatus: nextStatus,
          bedSync,
        },
      },
    });

    return {
      id: updated.id,
      appointmentNumber: updated.appointmentNumber,
      status: params.input.status,
      notes: updated.notes,
      bedSync,
    };
  });
}
