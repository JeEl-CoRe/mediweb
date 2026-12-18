import { randomBytes } from "node:crypto";
import { computeAvailableBedCount } from "@/lib/beds";
import { prisma } from "@/lib/db";
import {
  computeAppointmentQueuePosition,
  type AppointmentQueuePosition,
} from "@/lib/services/doctor-queue";
import type { CreateAppointmentInput } from "@/lib/validators/appointment";
import {
  AppointmentStatus,
  AppointmentType,
  HospitalApprovalStatus,
  Role,
} from "@/lib/generated/prisma/client";

export interface PatientAppointmentItem {
  id: string;
  appointmentNumber: string;
  type: "DOCTOR" | "BED";
  status: "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";
  scheduledAt: string;
  reason: string | null;
  notes: string | null;
  createdAt: string;
  hospital: {
    id: string;
    name: string;
    area: string;
    city: string;
    phone: string;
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
    ward: string | null;
    type: string;
    pricePerDay: number;
  } | null;
  queue: AppointmentQueuePosition | null;
}

export async function listPatientAppointments(
  patientId: string
): Promise<PatientAppointmentItem[]> {
  const rows = await prisma.appointment.findMany({
    where: { patientId },
    orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
    include: {
      hospital: {
        select: { id: true, name: true, area: true, city: true, phone: true },
      },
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
        },
      },
    },
  });

  return Promise.all(
    rows.map(async (row) => {
      const isActiveDoctorVisit =
        row.type === AppointmentType.DOCTOR &&
        Boolean(row.doctorId) &&
        (row.status === AppointmentStatus.PENDING ||
          row.status === AppointmentStatus.ACCEPTED);

      const queue = isActiveDoctorVisit
        ? await computeAppointmentQueuePosition({
            appointmentId: row.id,
            hospitalId: row.hospitalId,
            doctorId: row.doctorId!,
            scheduledAt: row.scheduledAt,
            createdAt: row.createdAt,
          })
        : null;

      return {
        id: row.id,
        appointmentNumber: row.appointmentNumber,
        type: row.type,
        status: row.status,
        scheduledAt: row.scheduledAt.toISOString(),
        reason: row.reason,
        notes: row.notes,
        createdAt: row.createdAt.toISOString(),
        hospital: row.hospital,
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
              ward: row.bed.ward,
              type: row.bed.type,
              pricePerDay: row.bed.pricePerDay,
            }
          : null,
        queue,
      };
    })
  );
}

export async function createPatientAppointment(
  patientId: string,
  input: CreateAppointmentInput
): Promise<PatientAppointmentItem> {
  const now = new Date();
  let scheduledDate = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledDate.getTime())) {
    throw new Error("INVALID_SCHEDULE_DATE");
  }

  // For same-day DOCTOR bookings, always stamp the true live booking time so
  // App appointments never carry a synthetic noon timestamp earlier than Walk-Ins.
  if (
    input.type === "DOCTOR" &&
    scheduledDate.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)
  ) {
    scheduledDate = now;
  }

    const createdRecord = await prisma.$transaction(async (tx) => {
    const hospital = await tx.hospital.findFirst({
      where: {
        id: input.hospitalId,
        isConnected: true,
        approvalStatus: HospitalApprovalStatus.APPROVED,
      },
      select: { id: true, name: true, area: true, city: true, phone: true },
    });

    if (!hospital) {
      throw new Error("HOSPITAL_UNAVAILABLE");
    }

    let validatedDoctorId: string | null = null;
    let validatedBedId: string | null = null;

    if (input.type === "DOCTOR") {
      const doctor = await tx.doctorProfile.findFirst({
        where: {
          id: input.doctorId!,
          hospitalId: hospital.id,
          user: { isActive: true },
        },
        select: { id: true },
      });

      if (!doctor) {
        throw new Error("DOCTOR_NOT_IN_HOSPITAL");
      }
      validatedDoctorId = doctor.id;
    } else {
      const bed = await tx.bed.findFirst({
        where: {
          id: input.bedId!,
          hospitalId: hospital.id,
        },
        select: {
          id: true,
          totalCount: true,
          occupiedCount: true,
          maintenanceCount: true,
        },
      });

      if (!bed || bed.totalCount <= 0) {
        throw new Error("BED_NOT_IN_HOSPITAL");
      }
      if (computeAvailableBedCount(bed) <= 0) {
        throw new Error("BED_NOT_AVAILABLE");
      }
      validatedBedId = bed.id;
    }

    const year = new Date().getUTCFullYear();
    const existingCount = await tx.appointment.count();
    let appointmentNumber = `APT-${year}-${String(existingCount + 1).padStart(4, "0")}`;

    const duplicate = await tx.appointment.findUnique({
      where: { appointmentNumber },
      select: { id: true },
    });
    if (duplicate) {
      appointmentNumber = `APT-${year}-${randomBytes(3).toString("hex").toUpperCase()}`;
    }

    const created = await tx.appointment.create({
      data: {
        appointmentNumber,
        type:
          input.type === "DOCTOR"
            ? AppointmentType.DOCTOR
            : AppointmentType.BED,
        status: AppointmentStatus.PENDING,
        patientId,
        hospitalId: hospital.id,
        doctorId: validatedDoctorId,
        bedId: validatedBedId,
        scheduledAt: scheduledDate,
        reason: input.reason || null,
        notes: input.notes || null,
      },
      include: {
        hospital: {
          select: { id: true, name: true, area: true, city: true, phone: true },
        },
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
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: patientId,
        actorRole: Role.PATIENT,
        action: "APPOINTMENT_BOOKED",
        entityType: "Appointment",
        entityId: created.id,
        metadata: {
          appointmentNumber: created.appointmentNumber,
          type: created.type,
          hospitalId: hospital.id,
        },
      },
    });

    return {
      id: created.id,
      appointmentNumber: created.appointmentNumber,
      type: created.type,
      status: created.status,
      scheduledAt: created.scheduledAt,
      createdAt: created.createdAt,
      reason: created.reason,
      notes: created.notes,
      hospitalId: hospital.id,
      doctorId: created.doctorId,
      hospital: created.hospital,
      doctor: created.doctor
        ? {
            id: created.doctor.id,
            name: created.doctor.user.name,
            specialization: created.doctor.specialization,
            consultationFee: created.doctor.consultationFee,
          }
        : null,
      bed: created.bed
        ? {
            id: created.bed.id,
            bedNumber: created.bed.bedNumber,
            ward: created.bed.ward,
            type: created.bed.type,
            pricePerDay: created.bed.pricePerDay,
          }
        : null,
    };
  });

  const queue =
    createdRecord.type === AppointmentType.DOCTOR && createdRecord.doctorId
      ? await computeAppointmentQueuePosition({
          appointmentId: createdRecord.id,
          hospitalId: createdRecord.hospitalId,
          doctorId: createdRecord.doctorId,
          scheduledAt: createdRecord.scheduledAt,
          createdAt: createdRecord.createdAt,
        })
      : null;

  return {
    id: createdRecord.id,
    appointmentNumber: createdRecord.appointmentNumber,
    type: createdRecord.type,
    status: createdRecord.status,
    scheduledAt: createdRecord.scheduledAt.toISOString(),
    reason: createdRecord.reason,
    notes: createdRecord.notes,
    createdAt: createdRecord.createdAt.toISOString(),
    hospital: createdRecord.hospital,
    doctor: createdRecord.doctor,
    bed: createdRecord.bed,
    queue,
  };
}

export async function cancelPatientAppointment(
  appointmentId: string,
  patientId: string
): Promise<{ id: string; appointmentNumber: string; status: "CANCELLED" }> {
  return prisma.$transaction(async (tx) => {
    // Strictly scoped to patientId — prevents cross-patient IDOR
    const existing = await tx.appointment.findFirst({
      where: {
        id: appointmentId,
        patientId,
      },
      select: {
        id: true,
        appointmentNumber: true,
        status: true,
      },
    });

    if (!existing) {
      throw new Error("APPOINTMENT_NOT_FOUND");
    }

    if (existing.status !== AppointmentStatus.PENDING) {
      throw new Error("CANNOT_CANCEL_NON_PENDING");
    }

    await tx.appointment.update({
      where: { id: existing.id },
      data: { status: AppointmentStatus.CANCELLED },
    });

    await tx.auditLog.create({
      data: {
        actorId: patientId,
        actorRole: Role.PATIENT,
        action: "APPOINTMENT_CANCELLED_BY_PATIENT",
        entityType: "Appointment",
        entityId: existing.id,
        metadata: { appointmentNumber: existing.appointmentNumber },
      },
    });

    return {
      id: existing.id,
      appointmentNumber: existing.appointmentNumber,
      status: "CANCELLED",
    };
  });
}
