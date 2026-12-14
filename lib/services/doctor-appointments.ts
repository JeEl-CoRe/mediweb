import { prisma } from "@/lib/db";
import {
  AppointmentStatus,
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
  completedCount: number;
  assignedPatientsCount: number;
  issuedPrescriptionsCount: number;
}

export async function listDoctorAppointments(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
}): Promise<{
  appointments: DoctorAppointmentItem[];
  summary: DoctorQueueSummary;
}> {
  const [rows, distinctPatients, issuedPrescriptionsCount] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
      },
      orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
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

  const priority: Record<AppointmentStatus, number> = {
    ACCEPTED: 0,
    PENDING: 1,
    COMPLETED: 2,
    REJECTED: 3,
    CANCELLED: 4,
  };

  rows.sort((a, b) => {
    const pDiff = priority[a.status] - priority[b.status];
    if (pDiff !== 0) return pDiff;
    return b.scheduledAt.getTime() - a.scheduledAt.getTime();
  });

  const acceptedCount = rows.filter(
    (r) => r.status === AppointmentStatus.ACCEPTED
  ).length;
  const completedCount = rows.filter(
    (r) => r.status === AppointmentStatus.COMPLETED
  ).length;

  return {
    appointments: rows.map((row) => ({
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
      acceptedCount,
      completedCount,
      assignedPatientsCount: distinctPatients.length,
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
        },
      },
    });

    return {
      id: updated.id,
      appointmentNumber: updated.appointmentNumber,
      status: "COMPLETED",
      notes: updated.notes,
    };
  });
}
