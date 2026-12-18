import { randomBytes } from "node:crypto";
import {
  computeAvailableBedCount,
  deriveBedCategoryStatus,
  getBedCategoryLabel,
} from "@/lib/beds";
import { prisma } from "@/lib/db";
import { compareAcceptedQueueOrder } from "@/lib/queue-order";
import {
  computeAgeFromDob,
  dateOfBirthFromAge,
  isWalkInVisit,
  resolveOrCreatePatientForWalkIn,
  WALKIN_EMAIL_DOMAIN,
} from "@/lib/services/patient-identity";
import {
  computeAppointmentQueuePosition,
  getUtcDayBounds,
} from "@/lib/services/doctor-queue";
import { toNumericWeight, type AppointmentVitalsInfo } from "@/lib/vitals";
import type {
  CreateManualAppointmentInput,
  SavePatientVitalsInput,
  UpdateAppointmentStatusInput,
} from "@/lib/validators/receptionist";
import {
  AppointmentStatus,
  AppointmentType,
  Role,
} from "@/lib/generated/prisma/client";

export { WALKIN_EMAIL_DOMAIN };

export interface HospitalDoctorOption {
  id: string;
  name: string;
  specialization: string;
  consultationFee: number;
}

export interface ReceptionistAppointmentItem {
  id: string;
  appointmentNumber: string;
  type: "DOCTOR" | "BED";
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  isWalkIn: boolean;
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
    age: number | null;
    gender: string | null;
  };
  vitals: AppointmentVitalsInfo;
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
  status: "ACCEPTED" | "REJECTED";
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
  PENDING: [AppointmentStatus.ACCEPTED, AppointmentStatus.REJECTED],
  ACCEPTED: [],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export async function listHospitalDoctors(
  hospitalId: string
): Promise<HospitalDoctorOption[]> {
  const doctors = await prisma.doctorProfile.findMany({
    where: {
      hospitalId,
      user: { isActive: true },
    },
    orderBy: [{ specialization: "asc" }, { user: { name: "asc" } }],
    select: {
      id: true,
      specialization: true,
      consultationFee: true,
      user: { select: { name: true } },
    },
  });

  return doctors.map((doc) => ({
    id: doc.id,
    name: doc.user.name,
    specialization: doc.specialization,
    consultationFee: doc.consultationFee,
  }));
}

export async function listHospitalAppointments(
  hospitalId: string
): Promise<ReceptionistAppointmentItem[]> {
  const rows = await prisma.appointment.findMany({
    where: { hospitalId },
    orderBy: [{ createdAt: "desc" }],
    include: {
      patient: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          patientProfile: {
            select: {
              dateOfBirth: true,
              gender: true,
              vitalBp: true,
              vitalPulse: true,
              vitalWeightKg: true,
              vitalSugar: true,
              vitalsRecordedAt: true,
              vitalsAppointmentId: true,
            },
          },
        },
      },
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
    if (a.status === AppointmentStatus.ACCEPTED) {
      return compareAcceptedQueueOrder(a, b);
    }
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  return rows.map((row) => ({
    id: row.id,
    appointmentNumber: row.appointmentNumber,
    type: row.type,
    status: row.status,
    isWalkIn: isWalkInVisit(row.appointmentNumber, row.patient.email),
    scheduledAt: row.scheduledAt.toISOString(),
    reason: row.reason,
    notes: row.notes,
    handledAt: row.handledAt ? row.handledAt.toISOString() : null,
    handledByName: row.handledBy?.name ?? null,
    createdAt: row.createdAt.toISOString(),
    patient: {
      id: row.patient.id,
      name: row.patient.name,
      email: row.patient.email,
      phone: row.patient.phone,
      age: computeAgeFromDob(row.patient.patientProfile?.dateOfBirth),
      gender: row.patient.patientProfile?.gender ?? null,
    },
    vitals: {
      bp: row.patient.patientProfile?.vitalBp ?? null,
      pulse: row.patient.patientProfile?.vitalPulse ?? null,
      weightKg: toNumericWeight(row.patient.patientProfile?.vitalWeightKg),
      sugar: row.patient.patientProfile?.vitalSugar ?? null,
      recordedAt: row.patient.patientProfile?.vitalsRecordedAt
        ? row.patient.patientProfile.vitalsRecordedAt.toISOString()
        : null,
      recordedForThisVisit:
        row.patient.patientProfile?.vitalsAppointmentId === row.id &&
        Boolean(row.patient.patientProfile?.vitalBp) &&
        row.patient.patientProfile?.vitalWeightKg !== null,
    },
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

export async function createManualWalkInAppointment(params: {
  hospitalId: string;
  receptionistUserId: string;
  input: CreateManualAppointmentInput;
}): Promise<{
  appointment: ReceptionistAppointmentItem;
  queueNumber: number | null;
}> {
  const now = new Date();
  const normalizedDigits = params.input.patientPhone.replace(/\D/g, "");
  if (normalizedDigits.length < 7) {
    throw new Error("INVALID_PHONE");
  }

  const created = await prisma.$transaction(async (tx) => {
    let assignedDoctorId: string | null = null;
    let wasAutoAssigned = false;

    if (params.input.doctorId) {
      // Strictly ensure preferred doctor belongs to receptionist's assigned hospital
      const preferred = await tx.doctorProfile.findFirst({
        where: {
          id: params.input.doctorId,
          hospitalId: params.hospitalId,
          user: { isActive: true },
        },
        select: { id: true },
      });

      if (!preferred) {
        throw new Error("DOCTOR_NOT_IN_HOSPITAL");
      }
      assignedDoctorId = preferred.id;
    } else {
      // Optional doctor preference omitted -> auto-assign hospital doctor with shortest live queue today
      const activeDoctors = await tx.doctorProfile.findMany({
        where: {
          hospitalId: params.hospitalId,
          user: { isActive: true },
        },
        orderBy: { id: "asc" },
        select: { id: true },
      });

      if (activeDoctors.length > 0) {
        const { start, end } = getUtcDayBounds(now);
        const queueCounts = await Promise.all(
          activeDoctors.map(async (doc) => ({
            id: doc.id,
            count: await tx.appointment.count({
              where: {
                hospitalId: params.hospitalId,
                doctorId: doc.id,
                type: AppointmentType.DOCTOR,
                status: {
                  in: [AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED],
                },
                scheduledAt: { gte: start, lte: end },
              },
            }),
          }))
        );
        queueCounts.sort((a, b) => a.count - b.count);
        assignedDoctorId = queueCounts[0].id;
        wasAutoAssigned = true;
      }
    }

    // Automatically link walk-in to an existing same-name App or Walk-In patient
    // so both App and Walk-In history point to one unified patient record
    const resolvedPatient = await resolveOrCreatePatientForWalkIn(tx, {
      hospitalId: params.hospitalId,
      patientName: params.input.patientName,
      patientPhone: params.input.patientPhone,
    });
    const patientId = resolvedPatient.patientId;

    // Persist age & gender recorded at front desk onto PatientProfile
    const computedDob = dateOfBirthFromAge(params.input.patientAge, now);
    await tx.patientProfile.upsert({
      where: { userId: patientId },
      create: {
        userId: patientId,
        dateOfBirth: computedDob,
        gender: params.input.patientGender,
      },
      update: {
        dateOfBirth: computedDob,
        gender: params.input.patientGender,
      },
    });

    const year = now.getUTCFullYear();
    const existingCount = await tx.appointment.count();
    let appointmentNumber = `WLK-${year}-${String(existingCount + 1).padStart(4, "0")}`;
    const duplicate = await tx.appointment.findUnique({
      where: { appointmentNumber },
      select: { id: true },
    });
    if (duplicate) {
      appointmentNumber = `WLK-${year}-${randomBytes(3).toString("hex").toUpperCase()}`;
    }

    const deskNote = params.input.doctorId
      ? "Walk-in appointment registered at front desk"
      : wasAutoAssigned
        ? "Walk-in appointment (no preference — auto-assigned to available doctor)"
        : "Walk-in appointment registered at front desk (no doctor preference)";

    const row = await tx.appointment.create({
      data: {
        appointmentNumber,
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.ACCEPTED,
        patientId,
        hospitalId: params.hospitalId,
        doctorId: assignedDoctorId,
        scheduledAt: now,
        reason: params.input.reason,
        notes: deskNote,
        handledById: params.receptionistUserId,
        handledAt: now,
      },
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            patientProfile: {
            select: {
              dateOfBirth: true,
              gender: true,
              vitalBp: true,
              vitalPulse: true,
              vitalWeightKg: true,
              vitalSugar: true,
              vitalsRecordedAt: true,
              vitalsAppointmentId: true,
            },
          },
          },
        },
        handledBy: { select: { name: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            consultationFee: true,
            user: { select: { name: true } },
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: "APPOINTMENT_WALKIN_CREATED",
        entityType: "Appointment",
        entityId: row.id,
        metadata: {
          hospitalId: params.hospitalId,
          appointmentNumber: row.appointmentNumber,
          patientId,
          doctorId: assignedDoctorId,
          wasAutoAssigned,
        },
      },
    });

    return row;
  });

  const queuePosition = created.doctorId
    ? await computeAppointmentQueuePosition({
        appointmentId: created.id,
        hospitalId: params.hospitalId,
        doctorId: created.doctorId,
        scheduledAt: created.scheduledAt,
        createdAt: created.createdAt,
      })
    : null;

  return {
    appointment: {
      id: created.id,
      appointmentNumber: created.appointmentNumber,
      type: created.type,
      status: created.status,
      isWalkIn: true,
      scheduledAt: created.scheduledAt.toISOString(),
      reason: created.reason,
      notes: created.notes,
      handledAt: created.handledAt ? created.handledAt.toISOString() : null,
      handledByName: created.handledBy?.name ?? null,
      createdAt: created.createdAt.toISOString(),
      patient: {
        id: created.patient.id,
        name: created.patient.name,
        email: created.patient.email,
        phone: created.patient.phone,
        age: computeAgeFromDob(created.patient.patientProfile?.dateOfBirth),
        gender: created.patient.patientProfile?.gender ?? null,
      },
      vitals: {
        bp: created.patient.patientProfile?.vitalBp ?? null,
        pulse: created.patient.patientProfile?.vitalPulse ?? null,
        weightKg: toNumericWeight(
          created.patient.patientProfile?.vitalWeightKg
        ),
        sugar: created.patient.patientProfile?.vitalSugar ?? null,
        recordedAt: created.patient.patientProfile?.vitalsRecordedAt
          ? created.patient.patientProfile.vitalsRecordedAt.toISOString()
          : null,
        recordedForThisVisit: false,
      },
      doctor: created.doctor
        ? {
            id: created.doctor.id,
            name: created.doctor.user.name,
            specialization: created.doctor.specialization,
            consultationFee: created.doctor.consultationFee,
          }
        : null,
      bed: null,
    },
    queueNumber: queuePosition?.queueNumber ?? null,
  };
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

export interface SaveVitalsResult {
  appointmentId: string;
  appointmentNumber: string;
  patientId: string;
  patientName: string;
  replacedPrevious: boolean;
  vitals: AppointmentVitalsInfo;
}

/**
 * Records or replaces a patient's vital signs (BP & Weight mandatory; Pulse & Sugar optional)
 * on their single PatientProfile row — never creating a duplicate vitals row on revisits.
 */
export async function saveAppointmentPatientVitals(params: {
  appointmentId: string;
  hospitalId: string;
  receptionistUserId: string;
  input: SavePatientVitalsInput;
}): Promise<SaveVitalsResult> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.appointment.findFirst({
      where: {
        id: params.appointmentId,
        hospitalId: params.hospitalId,
      },
      select: {
        id: true,
        appointmentNumber: true,
        type: true,
        patientId: true,
        patient: {
          select: {
            name: true,
            patientProfile: {
              select: {
                vitalBp: true,
                vitalWeightKg: true,
                vitalsAppointmentId: true,
              },
            },
          },
        },
      },
    });

    if (!existing) {
      throw new Error("APPOINTMENT_NOT_FOUND");
    }

    if (existing.type !== AppointmentType.DOCTOR) {
      throw new Error("VITALS_DOCTOR_ONLY");
    }

    const hadPreviousVitals = Boolean(
      existing.patient.patientProfile?.vitalBp ||
        existing.patient.patientProfile?.vitalWeightKg !== null
    );
    const now = new Date();

    // Upsert strictly on the unique userId so revisits replace in-place with zero extra rows
    const savedProfile = await tx.patientProfile.upsert({
      where: { userId: existing.patientId },
      create: {
        userId: existing.patientId,
        vitalBp: params.input.bp,
        vitalWeightKg: params.input.weightKg,
        vitalPulse: params.input.pulse,
        vitalSugar: params.input.sugar,
        vitalsRecordedAt: now,
        vitalsAppointmentId: existing.id,
      },
      update: {
        vitalBp: params.input.bp,
        vitalWeightKg: params.input.weightKg,
        vitalPulse: params.input.pulse,
        vitalSugar: params.input.sugar,
        vitalsRecordedAt: now,
        vitalsAppointmentId: existing.id,
      },
      select: {
        vitalBp: true,
        vitalPulse: true,
        vitalWeightKg: true,
        vitalSugar: true,
        vitalsRecordedAt: true,
        vitalsAppointmentId: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: "PATIENT_VITALS_RECORDED",
        entityType: "PatientProfile",
        entityId: existing.patientId,
        metadata: {
          hospitalId: params.hospitalId,
          appointmentId: existing.id,
          appointmentNumber: existing.appointmentNumber,
          replacedPrevious: hadPreviousVitals,
          bp: savedProfile.vitalBp,
          weightKg: toNumericWeight(savedProfile.vitalWeightKg),
          pulse: savedProfile.vitalPulse,
          sugar: savedProfile.vitalSugar,
        },
      },
    });

    return {
      appointmentId: existing.id,
      appointmentNumber: existing.appointmentNumber,
      patientId: existing.patientId,
      patientName: existing.patient.name,
      replacedPrevious: hadPreviousVitals,
      vitals: {
        bp: savedProfile.vitalBp,
        pulse: savedProfile.vitalPulse,
        weightKg: toNumericWeight(savedProfile.vitalWeightKg),
        sugar: savedProfile.vitalSugar,
        recordedAt: savedProfile.vitalsRecordedAt
          ? savedProfile.vitalsRecordedAt.toISOString()
          : now.toISOString(),
        recordedForThisVisit: true,
      },
    };
  });
}
