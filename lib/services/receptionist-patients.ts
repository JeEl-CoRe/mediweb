import { getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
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
        select: { scheduledAt: true },
      },
      _count: {
        select: {
          patientReports: { where: { hospitalId } },
          patientPrescriptions: { where: { hospitalId } },
        },
      },
    },
  });

  return patients.map((p) => ({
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
  }));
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
      patientAppointments: {
        where: { hospitalId },
        orderBy: { scheduledAt: "desc" },
        include: {
          doctor: { include: { user: { select: { name: true } } } },
          bed: { select: { bedNumber: true, type: true } },
        },
      },
      patientReports: {
        where: { hospitalId },
        orderBy: { recordedAt: "desc" },
        include: { uploadedBy: { select: { name: true } } },
      },
      patientPrescriptions: {
        where: { hospitalId },
        orderBy: { createdAt: "desc" },
        include: {
          prescribedBy: { select: { name: true } },
          _count: { select: { items: true } },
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
      itemsCount: rx._count.items,
    })),
  };
}
