import { prisma } from "@/lib/db";
import { toNumericWeight, type PatientVitalsSnapshot } from "@/lib/vitals";
import { Role } from "@/lib/generated/prisma/client";

export interface PatientMedicalReportItem {
  id: string;
  title: string;
  reportType: string;
  summary: string | null;
  fileUrl: string | null;
  vitals: PatientVitalsSnapshot;
  recordedAt: string;
  createdAt: string;
  doctorName: string;
  doctorSpecialization: string | null;
  hospital: {
    id: string;
    name: string;
    area: string;
    city: string;
    phone: string;
  };
}

export interface PatientPrescriptionMedicineItem {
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
  dispensedByName: string | null;
}

export interface PatientPrescriptionItem {
  id: string;
  appointmentNumber: string | null;
  diagnosis: string;
  notes: string | null;
  fileUrl: string | null;
  status: "PENDING_DISPENSE" | "PARTIALLY_DISPENSED" | "DISPENSED";
  hasOutOfStock: boolean;
  outOfStockCount: number;
  createdAt: string;
  updatedAt: string;
  hospital: {
    id: string;
    name: string;
    area: string;
    city: string;
    phone: string;
  };
  prescribedBy: {
    name: string;
    role: string;
  };
  items: PatientPrescriptionMedicineItem[];
}

export async function listPatientMedicalReports(
  patientId: string
): Promise<PatientMedicalReportItem[]> {
  // Strictly scoped to verified session patientId AND Doctor-authored reports only
  const rows = await prisma.medicalReport.findMany({
    where: {
      patientId,
      uploadedBy: { role: Role.DOCTOR },
    },
    orderBy: [{ recordedAt: "desc" }, { createdAt: "desc" }],
    include: {
      hospital: {
        select: { id: true, name: true, area: true, city: true, phone: true },
      },
      uploadedBy: {
        select: {
          name: true,
          doctorProfile: { select: { specialization: true } },
        },
      },
    },
  });

  return rows.map((r) => ({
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
    createdAt: r.createdAt.toISOString(),
    doctorName: r.uploadedBy.name,
    doctorSpecialization: r.uploadedBy.doctorProfile?.specialization ?? null,
    hospital: r.hospital,
  }));
}

export async function listPatientPrescriptions(
  patientId: string
): Promise<PatientPrescriptionItem[]> {
  // Strictly scoped to verified session patientId (cross-patient IDOR prevention)
  const rows = await prisma.prescription.findMany({
    where: { patientId },
    orderBy: [{ createdAt: "desc" }],
    include: {
      hospital: {
        select: { id: true, name: true, area: true, city: true, phone: true },
      },
      prescribedBy: { select: { name: true, role: true } },
      appointment: { select: { appointmentNumber: true } },
      items: {
        orderBy: [{ medicineName: "asc" }],
        include: {
          dispensedBy: { select: { name: true } },
        },
      },
    },
  });

  return rows.map((rx) => {
    const outOfStockCount = rx.items.filter((i) => i.isOutOfStock).length;
    return {
      id: rx.id,
      appointmentNumber: rx.appointment?.appointmentNumber ?? null,
      diagnosis: rx.diagnosis,
      notes: rx.notes,
      fileUrl: rx.fileUrl,
      status: rx.status,
      hasOutOfStock: outOfStockCount > 0,
      outOfStockCount,
      createdAt: rx.createdAt.toISOString(),
      updatedAt: rx.updatedAt.toISOString(),
      hospital: rx.hospital,
      prescribedBy: {
        name: rx.prescribedBy.name,
        role: rx.prescribedBy.role,
      },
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
        dispensedByName: item.dispensedBy?.name ?? null,
      })),
    };
  });
}
