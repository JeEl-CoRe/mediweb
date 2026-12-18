import { prisma } from "@/lib/db";
import type { StoredFileResult } from "@/lib/storage";
import type { CreateDoctorReportInput } from "@/lib/validators/doctor";
import { toNumericWeight, type PatientVitalsSnapshot } from "@/lib/vitals";
import { Role } from "@/lib/generated/prisma/client";

export interface DoctorMedicalReportRecord {
  id: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  title: string;
  reportType: string;
  summary: string;
  fileUrl: string | null;
  vitals: PatientVitalsSnapshot;
  recordedAt: string;
  createdAt: string;
}

export async function listDoctorReports(params: {
  doctorUserId: string;
  hospitalId: string;
}): Promise<DoctorMedicalReportRecord[]> {
  const rows = await prisma.medicalReport.findMany({
    where: {
      uploadedById: params.doctorUserId,
      hospitalId: params.hospitalId,
    },
    orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
    include: {
      patient: { select: { id: true, name: true, email: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    patientId: r.patient.id,
    patientName: r.patient.name,
    patientEmail: r.patient.email,
    title: r.title,
    reportType: r.reportType,
    summary: r.summary ?? "",
    fileUrl: r.fileUrl,
    vitals: {
      bp: r.vitalBp ?? null,
      pulse: r.vitalPulse ?? null,
      weightKg: toNumericWeight(r.vitalWeightKg),
      sugar: r.vitalSugar ?? null,
    },
    recordedAt: r.recordedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Verifies the target patient is assigned to this doctor at this hospital
 * BEFORE storing any optional attachment (prevents orphan files & cross-doctor IDOR).
 */
export async function verifyDoctorReportPatient(params: {
  doctorProfileId: string;
  doctorUserId: string;
  hospitalId: string;
  patientId: string;
}): Promise<{ id: string; name: string; email: string }> {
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
        {
          patientReports: {
            some: {
              uploadedById: params.doctorUserId,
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

  return patient;
}

export async function createDoctorReport(params: {
  doctorUserId: string;
  doctorProfileId: string;
  hospitalId: string;
  patientId: string;
  input: CreateDoctorReportInput;
  storedFile: StoredFileResult | null;
}): Promise<DoctorMedicalReportRecord> {
  const recordedAt =
    params.input.recordedAt && !Number.isNaN(Date.parse(params.input.recordedAt))
      ? new Date(params.input.recordedAt)
      : new Date();

  return prisma.$transaction(async (tx) => {
    // Automatically snapshot the patient's latest recorded vital signs onto the final report
    const patientProfile = await tx.patientProfile.findUnique({
      where: { userId: params.patientId },
      select: {
        vitalBp: true,
        vitalPulse: true,
        vitalWeightKg: true,
        vitalSugar: true,
      },
    });

    const created = await tx.medicalReport.create({
      data: {
        patientId: params.patientId,
        hospitalId: params.hospitalId,
        uploadedById: params.doctorUserId,
        title: params.input.title,
        reportType: params.input.reportType,
        summary: params.input.summary,
        fileUrl: params.storedFile?.fileUrl ?? null,
        vitalBp: patientProfile?.vitalBp ?? null,
        vitalPulse: patientProfile?.vitalPulse ?? null,
        vitalWeightKg: patientProfile?.vitalWeightKg ?? null,
        vitalSugar: patientProfile?.vitalSugar ?? null,
        recordedAt,
      },
      include: {
        patient: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.doctorUserId,
        actorRole: Role.DOCTOR,
        action: "DOCTOR_MEDICAL_REPORT_CREATED",
        entityType: "MedicalReport",
        entityId: created.id,
        metadata: {
          hospitalId: params.hospitalId,
          doctorProfileId: params.doctorProfileId,
          patientId: params.patientId,
          reportType: created.reportType,
          hasAttachment: Boolean(params.storedFile),
        },
      },
    });

    return {
      id: created.id,
      patientId: created.patient.id,
      patientName: created.patient.name,
      patientEmail: created.patient.email,
      title: created.title,
      reportType: created.reportType,
      summary: created.summary ?? "",
      fileUrl: created.fileUrl,
      vitals: {
        bp: created.vitalBp ?? null,
        pulse: created.vitalPulse ?? null,
        weightKg: toNumericWeight(created.vitalWeightKg),
        sugar: created.vitalSugar ?? null,
      },
      recordedAt: created.recordedAt.toISOString(),
      createdAt: created.createdAt.toISOString(),
    };
  });
}
