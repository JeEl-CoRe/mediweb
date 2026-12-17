import { prisma } from "@/lib/db";
import {
  AppointmentStatus,
  AppointmentType,
  Role,
} from "@/lib/generated/prisma/client";

export interface DoctorAppointmentItem {
  id: string;
  appointmentNumber: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  scheduledAt: string;
  reason: string | null;
  notes: string | null;
  handledAt: string | null;
  createdAt: string;
  prescriptionsCount: number;
  patient: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    bloodGroup: string | null;
    allergies: string | null;
  };
}

export interface DoctorQueueSummary {
  acceptedCount: number;
  waitingAfterCurrentCount: number;
  completedCount: number;
  assignedPatientsCount: number;
  issuedPrescriptionsCount: number;
}

/**
 * Finds the single active (#1 FIFO) ACCEPTED appointment for this doctor.
 * FIFO order: earliest scheduledAt, then earliest createdAt, then id.
 */
export async function getDoctorCurrentAcceptedAppointment(params: {
  doctorProfileId: string;
  hospitalId: string;
}): Promise<{ id: string; patientId: string } | null> {
  return prisma.appointment.findFirst({
    where: {
      doctorId: params.doctorProfileId,
      hospitalId: params.hospitalId,
      type: AppointmentType.DOCTOR,
      status: AppointmentStatus.ACCEPTED,
    },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true, patientId: true },
  });
}

export async function listDoctorAppointments(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
}): Promise<{
  appointments: DoctorAppointmentItem[];
  summary: DoctorQueueSummary;
}> {
  const [
    acceptedRows,
    completedRows,
    completedPatients,
    issuedPrescriptionsCount,
  ] = await Promise.all([
    // Strictly FIFO for active accepted queue: earliest booking is #1 (current patient)
    prisma.appointment.findMany({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.ACCEPTED,
      },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            patientProfile: {
              select: { bloodGroup: true, allergies: true },
            },
          },
        },
        _count: {
          select: { prescriptions: true },
        },
      },
    }),
    // Completed consultations (most recently completed first)
    prisma.appointment.findMany({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.COMPLETED,
      },
      orderBy: [{ handledAt: "desc" }, { createdAt: "desc" }],
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            patientProfile: {
              select: { bloodGroup: true, allergies: true },
            },
          },
        },
        _count: {
          select: { prescriptions: true },
        },
      },
    }),
    prisma.appointment.findMany({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        status: AppointmentStatus.COMPLETED,
      },
      select: { patientId: true },
      distinct: ["patientId"],
    }),
    prisma.prescription.count({
      where: {
        prescribedById: params.doctorUserId,
        hospitalId: params.hospitalId,
      },
    }),
  ]);

  // STRICT ONE-PATIENT-AT-A-TIME: expose ONLY the single #1 active ACCEPTED appointment to the Doctor.
  // Subsequent accepted patients stay hidden in the waiting queue until the current patient is marked completed.
  const currentAccepted = acceptedRows[0] ?? null;
  const visibleRows = currentAccepted
    ? [currentAccepted, ...completedRows]
    : completedRows;

  const visiblePatientIds = new Set(completedPatients.map((p) => p.patientId));
  if (currentAccepted) {
    visiblePatientIds.add(currentAccepted.patient.id);
  }

  return {
    appointments: visibleRows.map((row) => ({
      id: row.id,
      appointmentNumber: row.appointmentNumber,
      status: row.status,
      scheduledAt: row.scheduledAt.toISOString(),
      reason: row.reason,
      notes: row.notes,
      handledAt: row.handledAt ? row.handledAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      prescriptionsCount: row._count.prescriptions,
      patient: {
        id: row.patient.id,
        name: row.patient.name,
        email: row.patient.email,
        phone: row.patient.phone,
        bloodGroup: row.patient.patientProfile?.bloodGroup ?? null,
        allergies: row.patient.patientProfile?.allergies ?? null,
      },
    })),
    summary: {
      acceptedCount: acceptedRows.length,
      waitingAfterCurrentCount: Math.max(0, acceptedRows.length - 1),
      completedCount: completedRows.length,
      assignedPatientsCount: visiblePatientIds.size,
      issuedPrescriptionsCount,
    },
  };
}

export async function completeDoctorAppointment(params: {
  appointmentId: string;
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
  notes?: string;
}): Promise<{
  id: string;
  appointmentNumber: string;
  status: "COMPLETED";
  notes: string | null;
  remainingInQueue: number;
}> {
  return prisma.$transaction(async (tx) => {
    // Strictly scoped to this doctor's profile & hospital (prevents cross-doctor/hospital IDOR)
    const existing = await tx.appointment.findFirst({
      where: {
        id: params.appointmentId,
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
      },
      select: {
        id: true,
        appointmentNumber: true,
        status: true,
        notes: true,
        patientId: true,
      },
    });

    if (!existing) {
      throw new Error("APPOINTMENT_NOT_FOUND");
    }

    if (existing.status !== AppointmentStatus.ACCEPTED) {
      throw new Error("ONLY_ACCEPTED_CAN_COMPLETE");
    }

    // Strict FIFO enforcement: doctor can only complete the #1 current active patient
    const currentFirst = await tx.appointment.findFirst({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.ACCEPTED,
      },
      orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });

    if (!currentFirst || currentFirst.id !== existing.id) {
      throw new Error("NOT_CURRENT_QUEUE_PATIENT");
    }

    const trimmedNotes = params.notes?.trim() ?? "";
    const finalNotes = trimmedNotes !== "" ? trimmedNotes : existing.notes;

    const updated = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: AppointmentStatus.COMPLETED,
        notes: finalNotes,
        handledAt: new Date(),
      },
      select: {
        id: true,
        appointmentNumber: true,
        notes: true,
      },
    });

    const remainingInQueue = await tx.appointment.count({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.ACCEPTED,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.doctorUserId,
        actorRole: Role.DOCTOR,
        action: "APPOINTMENT_COMPLETED_BY_DOCTOR",
        entityType: "Appointment",
        entityId: updated.id,
        metadata: {
          hospitalId: params.hospitalId,
          doctorProfileId: params.doctorProfileId,
          patientId: existing.patientId,
          appointmentNumber: updated.appointmentNumber,
          remainingInQueue,
        },
      },
    });

    return {
      id: updated.id,
      appointmentNumber: updated.appointmentNumber,
      status: "COMPLETED",
      notes: updated.notes,
      remainingInQueue,
    };
  });
}
