import { getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { getDoctorCurrentAcceptedAppointment } from "@/lib/services/doctor-appointments";
import { AppointmentStatus, Role } from "@/lib/generated/prisma/client";

export interface DoctorPatientSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  appointmentsCount: number;
  reportsCount: number;
  prescriptionsCount: number;
  lastVisitAt: string | null;
}

export interface DoctorPatientHistory {
  patient: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    profile: {
      dateOfBirth: string | null;
      gender: string | null;
      bloodGroup: string | null;
      address: string | null;
      emergencyContact: string | null;
      allergies: string | null;
    } | null;
  };
  appointments: Array<{
    id: string;
    appointmentNumber: string;
    type: string;
    status: string;
    scheduledAt: string;
    reason: string | null;
    notes: string | null;
    doctorName: string | null;
    isOwnDoctor: boolean;
    bedLabel: string | null;
  }>;
  reports: Array<{
    id: string;
    title: string;
    reportType: string;
    summary: string | null;
    fileUrl: string | null;
    recordedAt: string;
    uploadedByName: string;
  }>;
  prescriptions: Array<{
    id: string;
    diagnosis: string;
    notes: string | null;
    fileUrl: string | null;
    status: string;
    createdAt: string;
    prescribedByName: string;
    items: Array<{
      id: string;
      medicineName: string;
      dosage: string;
      frequency: string;
      duration: string;
      quantity: number;
      instructions: string | null;
      isOutOfStock: boolean;
      isDispensed: boolean;
    }>;
  }>;
}

export async function listDoctorPatients(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
}): Promise<DoctorPatientSummary[]> {
  // Strict one-patient-at-a-time: only expose the #1 current active patient + already-completed patients
  const currentAccepted = await getDoctorCurrentAcceptedAppointment({
    doctorProfileId: params.doctorProfileId,
    hospitalId: params.hospitalId,
  });

  const patients = await prisma.user.findMany({
    where: {
      role: Role.PATIENT,
      OR: [
        ...(currentAccepted ? [{ id: currentAccepted.patientId }] : []),
        {
          patientAppointments: {
            some: {
              doctorId: params.doctorProfileId,
              hospitalId: params.hospitalId,
              status: AppointmentStatus.COMPLETED,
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
    orderBy: { name: "asc" },
    include: {
      patientProfile: { select: { bloodGroup: true, allergies: true } },
      patientAppointments: {
        where: { hospitalId: params.hospitalId },
        orderBy: { scheduledAt: "desc" },
        select: { scheduledAt: true },
      },
      patientReports: {
        where: { hospitalId: params.hospitalId },
        select: { id: true },
      },
      patientPrescriptions: {
        where: { hospitalId: params.hospitalId },
        select: { id: true },
      },
    },
  });

  return patients.map((p) => ({
    id: p.id,
    name: p.name,
    email: p.email,
    phone: p.phone,
    bloodGroup: p.patientProfile?.bloodGroup ?? null,
    allergies: p.patientProfile?.allergies ?? null,
    appointmentsCount: p.patientAppointments.length,
    reportsCount: p.patientReports.length,
    prescriptionsCount: p.patientPrescriptions.length,
    lastVisitAt: p.patientAppointments[0]?.scheduledAt.toISOString() ?? null,
  }));
}

export async function getDoctorPatientHistory(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
  patientId: string;
}): Promise<DoctorPatientHistory | null> {
  // Verify patient is assigned to this doctor at this hospital (cross-doctor/hospital IDOR prevention)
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
    include: {
      patientProfile: true,
      patientAppointments: {
        where: { hospitalId: params.hospitalId },
        orderBy: { scheduledAt: "desc" },
        include: {
          doctor: {
            select: {
              id: true,
              user: { select: { name: true } },
            },
          },
          bed: { select: { type: true } },
        },
      },
      patientReports: {
        where: { hospitalId: params.hospitalId },
        orderBy: { recordedAt: "desc" },
        include: { uploadedBy: { select: { name: true } } },
      },
      patientPrescriptions: {
        where: { hospitalId: params.hospitalId },
        orderBy: { createdAt: "desc" },
        include: {
          prescribedBy: { select: { name: true } },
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
            },
          },
        },
      },
    },
  });

  if (!patient) return null;

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      email: patient.email,
      phone: patient.phone,
      profile: patient.patientProfile
        ? {
            dateOfBirth: patient.patientProfile.dateOfBirth
              ? patient.patientProfile.dateOfBirth.toISOString()
              : null,
            gender: patient.patientProfile.gender,
            bloodGroup: patient.patientProfile.bloodGroup,
            address: patient.patientProfile.address,
            emergencyContact: patient.patientProfile.emergencyContact,
            allergies: patient.patientProfile.allergies,
          }
        : null,
    },
    appointments: patient.patientAppointments.map((a) => ({
      id: a.id,
      appointmentNumber: a.appointmentNumber,
      type: a.type,
      status: a.status,
      scheduledAt: a.scheduledAt.toISOString(),
      reason: a.reason,
      notes: a.notes,
      doctorName: a.doctor?.user.name ?? null,
      isOwnDoctor: a.doctor?.id === params.doctorProfileId,
      bedLabel: a.bed ? `${getBedCategoryLabel(a.bed.type)} Bed` : null,
    })),
    reports: patient.patientReports.map((r) => ({
      id: r.id,
      title: r.title,
      reportType: r.reportType,
      summary: r.summary,
      fileUrl: r.fileUrl,
      recordedAt: r.recordedAt.toISOString(),
      uploadedByName: r.uploadedBy.name,
    })),
    prescriptions: patient.patientPrescriptions.map((rx) => ({
      id: rx.id,
      diagnosis: rx.diagnosis,
      notes: rx.notes,
      fileUrl: rx.fileUrl,
      status: rx.status,
      createdAt: rx.createdAt.toISOString(),
      prescribedByName: rx.prescribedBy.name,
      items: rx.items,
    })),
  };
}
