import { getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { getDoctorCurrentAcceptedAppointment } from "@/lib/services/doctor-appointments";
import {
  consolidatePatientDirectoryRows,
  isWalkInAppointmentNumber,
  isWalkInEmail,
  resolveLinkedHospitalPatientIds,
} from "@/lib/services/patient-identity";
import { toNumericWeight, type PatientVitalsSnapshot } from "@/lib/vitals";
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
  hasAppAccount: boolean;
  hasAppVisits: boolean;
  hasWalkInVisits: boolean;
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
      vitals: PatientVitalsSnapshot;
      vitalsRecordedAt: string | null;
    } | null;
  };
  appointments: Array<{
    id: string;
    appointmentNumber: string;
    type: string;
    status: string;
    isWalkIn: boolean;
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
    vitals: PatientVitalsSnapshot;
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
        select: { appointmentNumber: true, scheduledAt: true },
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

  const mapped: DoctorPatientSummary[] = patients.map((p) => {
    const isWalkInAccount = isWalkInEmail(p.email);
    const hasWalkInAppt = p.patientAppointments.some((a) =>
      isWalkInAppointmentNumber(a.appointmentNumber)
    );
    const hasAppAppt = p.patientAppointments.some(
      (a) => !isWalkInAppointmentNumber(a.appointmentNumber)
    );

    return {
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
      hasAppAccount: !isWalkInAccount,
      hasAppVisits: hasAppAppt,
      hasWalkInVisits: isWalkInAccount || hasWalkInAppt,
    };
  });

  return consolidatePatientDirectoryRows(mapped);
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
    },
  });

  if (!patient) return null;

  // Include any legacy same-name walk-in records at this hospital so the timeline is always unified
  const linkedPatientIds = await resolveLinkedHospitalPatientIds({
    primaryUserId: patient.id,
    primaryName: patient.name,
    hospitalId: params.hospitalId,
  });

  const [appointments, reports, prescriptions] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        hospitalId: params.hospitalId,
        patientId: { in: linkedPatientIds },
      },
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
    }),
    prisma.medicalReport.findMany({
      where: {
        hospitalId: params.hospitalId,
        patientId: { in: linkedPatientIds },
      },
      orderBy: { recordedAt: "desc" },
      include: { uploadedBy: { select: { name: true } } },
    }),
    prisma.prescription.findMany({
      where: {
        hospitalId: params.hospitalId,
        patientId: { in: linkedPatientIds },
      },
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
    }),
  ]);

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
            vitals: {
              bp: patient.patientProfile.vitalBp ?? null,
              pulse: patient.patientProfile.vitalPulse ?? null,
              weightKg: toNumericWeight(patient.patientProfile.vitalWeightKg),
              sugar: patient.patientProfile.vitalSugar ?? null,
            },
            vitalsRecordedAt: patient.patientProfile.vitalsRecordedAt
              ? patient.patientProfile.vitalsRecordedAt.toISOString()
              : null,
          }
        : null,
    },
    appointments: appointments.map((a) => ({
      id: a.id,
      appointmentNumber: a.appointmentNumber,
      type: a.type,
      status: a.status,
      isWalkIn:
        isWalkInAppointmentNumber(a.appointmentNumber) ||
        a.patientId !== patient.id ||
        isWalkInEmail(patient.email),
      scheduledAt: a.scheduledAt.toISOString(),
      reason: a.reason,
      notes: a.notes,
      doctorName: a.doctor?.user.name ?? null,
      isOwnDoctor: a.doctor?.id === params.doctorProfileId,
      bedLabel: a.bed ? `${getBedCategoryLabel(a.bed.type)} Bed` : null,
    })),
    reports: reports.map((r) => ({
      id: r.id,
      title: r.title,
      reportType: r.reportType,
      summary: r.summary,
      fileUrl: r.fileUrl,
      vitals: {
        bp: r.vitalBp ?? null,
        pulse: r.vitalPulse ?? null,
        weightKg: toNumericWeight(r.vitalWeightKg),
        sugar: r.vitalSugar ?? null,
      },
      recordedAt: r.recordedAt.toISOString(),
      uploadedByName: r.uploadedBy.name,
    })),
    prescriptions: prescriptions.map((rx) => ({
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
