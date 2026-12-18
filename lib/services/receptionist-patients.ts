import { getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
import {
  consolidatePatientDirectoryRows,
  isWalkInAppointmentNumber,
  isWalkInEmail,
  resolveLinkedHospitalPatientIds,
} from "@/lib/services/patient-identity";
import { toNumericWeight, type PatientVitalsSnapshot } from "@/lib/vitals";
import { Role } from "@/lib/generated/prisma/client";

export interface HospitalPatientSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  bloodGroup: string | null;
  gender: string | null;
  appointmentsCount: number;
  reportsCount: number;
  prescriptionsCount: number;
  lastVisitAt: string | null;
  hasAppAccount: boolean;
  hasAppVisits: boolean;
  hasWalkInVisits: boolean;
}

export interface HospitalPatientHistory {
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
    itemsCount: number;
  }>;
}

export async function listHospitalPatients(
  hospitalId: string,
  searchQuery?: string
): Promise<HospitalPatientSummary[]> {
  const q = searchQuery?.trim() ?? "";

  const patients = await prisma.user.findMany({
    where: {
      role: Role.PATIENT,
      OR: [
        { patientAppointments: { some: { hospitalId } } },
        { patientReports: { some: { hospitalId } } },
        { patientPrescriptions: { some: { hospitalId } } },
      ],
      ...(q
        ? {
            AND: [
              {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { email: { contains: q, mode: "insensitive" } },
                  { phone: { contains: q, mode: "insensitive" } },
                ],
              },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    include: {
      patientProfile: { select: { bloodGroup: true, gender: true } },
      patientAppointments: {
        where: { hospitalId },
        orderBy: { scheduledAt: "desc" },
        select: { appointmentNumber: true, scheduledAt: true },
      },
      _count: {
        select: {
          patientReports: { where: { hospitalId } },
          patientPrescriptions: { where: { hospitalId } },
        },
      },
    },
  });

  const mapped: HospitalPatientSummary[] = patients.map((p) => {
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
      gender: p.patientProfile?.gender ?? null,
      appointmentsCount: p.patientAppointments.length,
      reportsCount: p._count.patientReports,
      prescriptionsCount: p._count.patientPrescriptions,
      lastVisitAt: p.patientAppointments[0]
        ? p.patientAppointments[0].scheduledAt.toISOString()
        : null,
      hasAppAccount: !isWalkInAccount,
      hasAppVisits: hasAppAppt,
      hasWalkInVisits: isWalkInAccount || hasWalkInAppt,
    };
  });

  return consolidatePatientDirectoryRows(mapped);
}

export async function getHospitalPatientHistory(
  hospitalId: string,
  patientId: string
): Promise<HospitalPatientHistory | null> {
  // Verify the patient belongs to this hospital (prevents cross-hospital lookup)
  const patient = await prisma.user.findFirst({
    where: {
      id: patientId,
      role: Role.PATIENT,
      OR: [
        { patientAppointments: { some: { hospitalId } } },
        { patientReports: { some: { hospitalId } } },
        { patientPrescriptions: { some: { hospitalId } } },
      ],
    },
    include: {
      patientProfile: true,
    },
  });

  if (!patient) return null;

  // Include any legacy same-name walk-in records at this hospital so history is unified
  const linkedPatientIds = await resolveLinkedHospitalPatientIds({
    primaryUserId: patient.id,
    primaryName: patient.name,
    hospitalId,
  });

  const [appointments, reports, prescriptions] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        hospitalId,
        patientId: { in: linkedPatientIds },
      },
      orderBy: { scheduledAt: "desc" },
      include: {
        doctor: { include: { user: { select: { name: true } } } },
        bed: { select: { bedNumber: true, type: true } },
      },
    }),
    prisma.medicalReport.findMany({
      where: {
        hospitalId,
        patientId: { in: linkedPatientIds },
      },
      orderBy: { recordedAt: "desc" },
      include: { uploadedBy: { select: { name: true } } },
    }),
    prisma.prescription.findMany({
      where: {
        hospitalId,
        patientId: { in: linkedPatientIds },
      },
      orderBy: { createdAt: "desc" },
      include: {
        prescribedBy: { select: { name: true } },
        _count: { select: { items: true } },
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
      itemsCount: rx._count.items,
    })),
  };
}
