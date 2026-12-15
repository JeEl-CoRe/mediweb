import { prisma } from "@/lib/db";
import type { StoredFileResult } from "@/lib/storage";
import type { UploadRecordInput } from "@/lib/validators/receptionist";
import { PrescriptionStatus, Role } from "@/lib/generated/prisma/client";

export interface RecentHospitalRecord {
  id: string;
  kind: "MEDICAL_REPORT" | "PRESCRIPTION";
  title: string;
  subtitle: string;
  patientName: string;
  patientId: string;
  fileUrl: string | null;
  uploadedByName: string;
  createdAt: string;
}

export async function listRecentHospitalUploads(
  hospitalId: string
): Promise<RecentHospitalRecord[]> {
  const [reports, prescriptions] = await Promise.all([
    prisma.medicalReport.findMany({
      where: { hospitalId },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        patient: { select: { id: true, name: true } },
        uploadedBy: { select: { name: true } },
      },
    }),
    prisma.prescription.findMany({
      where: { hospitalId, fileUrl: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        patient: { select: { id: true, name: true } },
        prescribedBy: { select: { name: true } },
      },
    }),
  ]);

  const combined: RecentHospitalRecord[] = [
    ...reports.map((r) => ({
      id: r.id,
      kind: "MEDICAL_REPORT" as const,
      title: r.title,
      subtitle: r.reportType,
      patientName: r.patient.name,
      patientId: r.patient.id,
      fileUrl: r.fileUrl,
      uploadedByName: r.uploadedBy.name,
      createdAt: r.createdAt.toISOString(),
    })),
    ...prescriptions.map((rx) => ({
      id: rx.id,
      kind: "PRESCRIPTION" as const,
      title: rx.diagnosis,
      subtitle: `Prescription (${rx.status.replace("_", " ")})`,
      patientName: rx.patient.name,
      patientId: rx.patient.id,
      fileUrl: rx.fileUrl,
      uploadedByName: rx.prescribedBy.name,
      createdAt: rx.createdAt.toISOString(),
    })),
  ];

  combined.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return combined.slice(0, 20);
}

export async function verifyHospitalRecordTarget(params: {
  hospitalId: string;
  patientId: string;
  appointmentId?: string;
}): Promise<{
  patientId: string;
  patientName: string;
  linkedAppointmentId: string | null;
}> {
  const patient = await prisma.user.findFirst({
    where: {
      id: params.patientId,
      role: Role.PATIENT,
      OR: [
        { patientAppointments: { some: { hospitalId: params.hospitalId } } },
        { patientReports: { some: { hospitalId: params.hospitalId } } },
        { patientPrescriptions: { some: { hospitalId: params.hospitalId } } },
      ],
    },
    select: { id: true, name: true },
  });

  if (!patient) {
    throw new Error("PATIENT_NOT_IN_HOSPITAL");
  }

  let linkedAppointmentId: string | null = null;
  if (params.appointmentId) {
    const appt = await prisma.appointment.findFirst({
      where: {
        id: params.appointmentId,
        hospitalId: params.hospitalId,
        patientId: patient.id,
      },
      select: { id: true },
    });
    if (!appt) {
      throw new Error("APPOINTMENT_NOT_IN_HOSPITAL");
    }
    linkedAppointmentId = appt.id;
  }

  return {
    patientId: patient.id,
    patientName: patient.name,
    linkedAppointmentId,
  };
}

export async function createHospitalUploadedRecord(params: {
  hospitalId: string;
  receptionistUserId: string;
  input: UploadRecordInput;
  storedFile: StoredFileResult;
}): Promise<RecentHospitalRecord> {
  const { patientId, patientName, linkedAppointmentId } =
    await verifyHospitalRecordTarget({
      hospitalId: params.hospitalId,
      patientId: params.input.patientId,
      appointmentId: params.input.appointmentId,
    });
  const patient = { id: patientId, name: patientName };

  if (params.input.recordKind === "MEDICAL_REPORT") {
    const recordedAt =
      params.input.recordedAt && !Number.isNaN(Date.parse(params.input.recordedAt))
        ? new Date(params.input.recordedAt)
        : new Date();

    const report = await prisma.$transaction(async (tx) => {
      const created = await tx.medicalReport.create({
        data: {
          patientId: patient.id,
          hospitalId: params.hospitalId,
          uploadedById: params.receptionistUserId,
          title: params.input.title!,
          reportType: params.input.reportType!,
          summary: params.input.summary || null,
          fileUrl: params.storedFile.fileUrl,
          recordedAt,
        },
        include: { uploadedBy: { select: { name: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorId: params.receptionistUserId,
          actorRole: Role.RECEPTIONIST,
          action: "MEDICAL_REPORT_UPLOADED",
          entityType: "MedicalReport",
          entityId: created.id,
          metadata: {
            hospitalId: params.hospitalId,
            patientId: patient.id,
            fileName: params.storedFile.fileName,
            storageBackend: params.storedFile.storageBackend,
          },
        },
      });

      return created;
    });

    return {
      id: report.id,
      kind: "MEDICAL_REPORT",
      title: report.title,
      subtitle: report.reportType,
      patientName: patient.name,
      patientId: patient.id,
      fileUrl: report.fileUrl,
      uploadedByName: report.uploadedBy.name,
      createdAt: report.createdAt.toISOString(),
    };
  }

  const prescription = await prisma.$transaction(async (tx) => {
    const created = await tx.prescription.create({
      data: {
        appointmentId: linkedAppointmentId,
        patientId: patient.id,
        hospitalId: params.hospitalId,
        prescribedById: params.receptionistUserId,
        diagnosis: params.input.diagnosis!,
        notes: params.input.notes || null,
        fileUrl: params.storedFile.fileUrl,
        status: PrescriptionStatus.PENDING_DISPENSE,
      },
      include: { prescribedBy: { select: { name: true } } },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.receptionistUserId,
        actorRole: Role.RECEPTIONIST,
        action: "PRESCRIPTION_UPLOADED_BY_RECEPTIONIST",
        entityType: "Prescription",
        entityId: created.id,
        metadata: {
          hospitalId: params.hospitalId,
          patientId: patient.id,
          fileName: params.storedFile.fileName,
          storageBackend: params.storedFile.storageBackend,
        },
      },
    });

    return created;
  });

  return {
    id: prescription.id,
    kind: "PRESCRIPTION",
    title: prescription.diagnosis,
    subtitle: "Prescription (PENDING DISPENSE)",
    patientName: patient.name,
    patientId: patient.id,
    fileUrl: prescription.fileUrl,
    uploadedByName: prescription.prescribedBy.name,
    createdAt: prescription.createdAt.toISOString(),
  };
}
