import { prisma } from "@/lib/db";
import type { StoredFileResult } from "@/lib/storage";
import type { CreateDoctorPrescriptionInput } from "@/lib/validators/doctor";
import { PrescriptionStatus, Role } from "@/lib/generated/prisma/client";

export interface DoctorPrescriptionItemRow {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  instructions: string | null;
  isOutOfStock: boolean;
  isDispensed: boolean;
  dispensedAt: string | null;
}

export interface DoctorPrescriptionRecord {
  id: string;
  appointmentId: string | null;
  appointmentNumber: string | null;
  patientId: string;
  patientName: string;
  patientEmail: string;
  diagnosis: string;
  notes: string | null;
  fileUrl: string | null;
  status: "PENDING_DISPENSE" | "PARTIALLY_DISPENSED" | "DISPENSED";
  createdAt: string;
  items: DoctorPrescriptionItemRow[];
}

export async function listDoctorPrescriptions(params: {
  doctorUserId: string;
  hospitalId: string;
}): Promise<DoctorPrescriptionRecord[]> {
  const rows = await prisma.prescription.findMany({
    where: {
      prescribedById: params.doctorUserId,
      hospitalId: params.hospitalId,
    },
    orderBy: { createdAt: "desc" },
    include: {
      patient: { select: { id: true, name: true, email: true } },
      appointment: { select: { appointmentNumber: true } },
      items: {
        orderBy: { medicineName: "asc" },
        select: {
          id: true,
          medicineName: true,
          dosage: true,
          frequency: true,
          duration: true,
          quantity: true,
          instructions: true,
          isOutOfStock: true,
          isDispensed: true,
          dispensedAt: true,
        },
      },
    },
  });

  return rows.map((rx) => ({
    id: rx.id,
    appointmentId: rx.appointmentId,
    appointmentNumber: rx.appointment?.appointmentNumber ?? null,
    patientId: rx.patient.id,
    patientName: rx.patient.name,
    patientEmail: rx.patient.email,
    diagnosis: rx.diagnosis,
    notes: rx.notes,
    fileUrl: rx.fileUrl,
    status: rx.status,
    createdAt: rx.createdAt.toISOString(),
    items: rx.items.map((item) => ({
      id: item.id,
      medicineName: item.medicineName,
      dosage: item.dosage,
      frequency: item.frequency,
      duration: item.duration,
      quantity: item.quantity,
      instructions: item.instructions,
      isOutOfStock: item.isOutOfStock,
      isDispensed: item.isDispensed,
      dispensedAt: item.dispensedAt ? item.dispensedAt.toISOString() : null,
    })),
  }));
}

/**
 * Verifies patient-to-doctor ownership BEFORE storing any uploaded attachment
 * so unauthorized requests never write orphaned files to storage.
 */
export async function verifyDoctorPrescriptionTarget(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
  patientId: string;
  appointmentId?: string;
}): Promise<{
  patientId: string;
  patientName: string;
  patientEmail: string;
  appointmentId: string | null;
}> {
  const patient = await prisma.user.findFirst({
    where: {
      id: params.patientId,
      role: Role.PATIENT,
      OR: [
        {
          patientAppointments: {
            some: {
              doctorId: params.doctorProfileId,
              hospitalId: params.hospitalId,
            },
          },
        },
        {
          patientPrescriptions: {
            some: {
              prescribedById: params.doctorUserId,
              hospitalId: params.hospitalId,
            },
          },
        },
      ],
    },
    select: { id: true, name: true, email: true },
  });

  if (!patient) {
    throw new Error("PATIENT_NOT_ASSIGNED");
  }

  let validatedAppointmentId: string | null = null;
  if (params.appointmentId && params.appointmentId.trim() !== "") {
    const appt = await prisma.appointment.findFirst({
      where: {
        id: params.appointmentId.trim(),
        doctorId: params.doctorProfileId,
        hospitalId: params.hospitalId,
        patientId: patient.id,
      },
      select: { id: true },
    });

    if (!appt) {
      throw new Error("APPOINTMENT_NOT_ASSIGNED");
    }
    validatedAppointmentId = appt.id;
  }

  return {
    patientId: patient.id,
    patientName: patient.name,
    patientEmail: patient.email,
    appointmentId: validatedAppointmentId,
  };
}

export async function createDoctorPrescription(params: {
  doctorUserId: string;
  doctorProfileId: string;
  hospitalId: string;
  patientId: string;
  appointmentId: string | null;
  input: CreateDoctorPrescriptionInput;
  storedFile: StoredFileResult | null;
}): Promise<DoctorPrescriptionRecord> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.prescription.create({
      data: {
        appointmentId: params.appointmentId,
        patientId: params.patientId,
        hospitalId: params.hospitalId,
        prescribedById: params.doctorUserId,
        diagnosis: params.input.diagnosis,
        notes: params.input.notes || null,
        fileUrl: params.storedFile?.fileUrl ?? null,
        status: PrescriptionStatus.PENDING_DISPENSE,
        items: {
          create: params.input.items.map((item) => ({
            medicineName: item.medicineName,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            quantity: item.quantity,
            instructions: item.instructions || null,
            isDispensed: false,
          })),
        },
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
        appointment: { select: { appointmentNumber: true } },
        items: {
          orderBy: { medicineName: "asc" },
          select: {
            id: true,
            medicineName: true,
            dosage: true,
            frequency: true,
            duration: true,
            quantity: true,
            instructions: true,
            isOutOfStock: true,
            isDispensed: true,
            dispensedAt: true,
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.doctorUserId,
        actorRole: Role.DOCTOR,
        action: "PRESCRIPTION_CREATED_BY_DOCTOR",
        entityType: "Prescription",
        entityId: created.id,
        metadata: {
          hospitalId: params.hospitalId,
          doctorProfileId: params.doctorProfileId,
          patientId: params.patientId,
          appointmentId: params.appointmentId,
          itemCount: created.items.length,
          hasAttachment: Boolean(params.storedFile),
        },
      },
    });

    return {
      id: created.id,
      appointmentId: created.appointmentId,
      appointmentNumber: created.appointment?.appointmentNumber ?? null,
      patientId: created.patient.id,
      patientName: created.patient.name,
      patientEmail: created.patient.email,
      diagnosis: created.diagnosis,
      notes: created.notes,
      fileUrl: created.fileUrl,
      status: created.status,
      createdAt: created.createdAt.toISOString(),
      items: created.items.map((item) => ({
        id: item.id,
        medicineName: item.medicineName,
        dosage: item.dosage,
        frequency: item.frequency,
        duration: item.duration,
        quantity: item.quantity,
        instructions: item.instructions,
        isOutOfStock: item.isOutOfStock,
        isDispensed: item.isDispensed,
        dispensedAt: item.dispensedAt ? item.dispensedAt.toISOString() : null,
      })),
    };
  });
}
