import { prisma } from "@/lib/db";
import { PrescriptionStatus, Role } from "@/lib/generated/prisma/client";

export interface PharmacyPrescriptionItemRow {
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

export interface PharmacyPrescriptionRecord {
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
  patient: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  prescribedBy: {
    id: string;
    name: string;
    role: string;
  };
  items: PharmacyPrescriptionItemRow[];
}

export interface PharmacySummary {
  pendingOrders: number;
  outOfStockOrders: number;
  outOfStockItems: number;
  pendingItems: number;
  completedOrders: number;
}

export type PharmacyView = "queue" | "history" | "all";

export async function listPharmacyPrescriptions(params: {
  hospitalId: string;
  view?: PharmacyView;
}): Promise<{
  prescriptions: PharmacyPrescriptionRecord[];
  summary: PharmacySummary;
}> {
  const view = params.view ?? "queue";
  const statusFilter =
    view === "queue"
      ? {
          in: [
            PrescriptionStatus.PENDING_DISPENSE,
            PrescriptionStatus.PARTIALLY_DISPENSED,
          ],
        }
      : view === "history"
        ? PrescriptionStatus.DISPENSED
        : undefined;

  const [
    rows,
    activeOrders,
    completedOrders,
    pendingItems,
    totalOutOfStockOrders,
    totalOutOfStockItems,
  ] = await Promise.all([
    prisma.prescription.findMany({
      where: {
        hospitalId: params.hospitalId,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      orderBy:
        view === "history" ? [{ updatedAt: "desc" }] : [{ createdAt: "desc" }],
      include: {
        patient: {
          select: { id: true, name: true, email: true, phone: true },
        },
        prescribedBy: {
          select: { id: true, name: true, role: true },
        },
        appointment: {
          select: { appointmentNumber: true },
        },
        items: {
          orderBy: [{ medicineName: "asc" }],
          include: {
            dispensedBy: { select: { name: true } },
          },
        },
      },
    }),
    prisma.prescription.findMany({
      where: {
        hospitalId: params.hospitalId,
        status: {
          in: [
            PrescriptionStatus.PENDING_DISPENSE,
            PrescriptionStatus.PARTIALLY_DISPENSED,
          ],
        },
      },
      select: {
        id: true,
        items: { select: { isOutOfStock: true } },
      },
    }),
    prisma.prescription.count({
      where: {
        hospitalId: params.hospitalId,
        status: PrescriptionStatus.DISPENSED,
      },
    }),
    prisma.prescriptionItem.count({
      where: {
        isDispensed: false,
        prescription: {
          hospitalId: params.hospitalId,
          status: {
            in: [
              PrescriptionStatus.PENDING_DISPENSE,
              PrescriptionStatus.PARTIALLY_DISPENSED,
            ],
          },
        },
      },
    }),
    prisma.prescription.count({
      where: {
        hospitalId: params.hospitalId,
        items: { some: { isOutOfStock: true } },
      },
    }),
    prisma.prescriptionItem.count({
      where: {
        isOutOfStock: true,
        prescription: { hospitalId: params.hospitalId },
      },
    }),
  ]);

  const activeOutOfStockOrders = activeOrders.filter((o) =>
    o.items.some((i) => i.isOutOfStock)
  ).length;
  const readyOrders = activeOrders.length - activeOutOfStockOrders;

  const mapped: PharmacyPrescriptionRecord[] = rows.map((rx) => {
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
      patient: rx.patient,
      prescribedBy: {
        id: rx.prescribedBy.id,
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

  if (view === "queue") {
    // Show ready-to-dispense orders first, then out-of-stock hold orders, newest first within each group
    mapped.sort((a, b) => {
      const aHold = a.hasOutOfStock ? 1 : 0;
      const bHold = b.hasOutOfStock ? 1 : 0;
      if (aHold !== bHold) return aHold - bHold;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }

  return {
    prescriptions: mapped,
    summary: {
      pendingOrders: readyOrders,
      outOfStockOrders: totalOutOfStockOrders,
      outOfStockItems: totalOutOfStockItems,
      pendingItems,
      completedOrders,
    },
  };
}

export async function setPrescriptionItemOutOfStock(params: {
  prescriptionId: string;
  itemId: string;
  hospitalId: string;
  pharmacistUserId: string;
  isOutOfStock: boolean;
}): Promise<{
  prescriptionId: string;
  itemId: string;
  medicineName: string;
  isOutOfStock: boolean;
  outOfStockCount: number;
}> {
  return prisma.$transaction(async (tx) => {
    const prescription = await tx.prescription.findFirst({
      where: {
        id: params.prescriptionId,
        hospitalId: params.hospitalId,
      },
      include: {
        items: {
          select: {
            id: true,
            medicineName: true,
            isOutOfStock: true,
            isDispensed: true,
          },
        },
      },
    });

    if (!prescription) {
      throw new Error("PRESCRIPTION_NOT_FOUND");
    }

    if (prescription.status === PrescriptionStatus.DISPENSED) {
      throw new Error("ALREADY_FULLY_DISPENSED");
    }

    const targetItem = prescription.items.find((i) => i.id === params.itemId);
    if (!targetItem) {
      throw new Error("ITEM_NOT_FOUND");
    }

    await tx.prescriptionItem.update({
      where: { id: targetItem.id },
      data: params.isOutOfStock
        ? {
            isOutOfStock: true,
            isDispensed: false,
            dispensedAt: null,
            dispensedById: null,
          }
        : {
            isOutOfStock: false,
          },
    });

    const outOfStockCount = prescription.items.reduce((count, item) => {
      const nextFlag =
        item.id === targetItem.id ? params.isOutOfStock : item.isOutOfStock;
      return count + (nextFlag ? 1 : 0);
    }, 0);

    await tx.auditLog.create({
      data: {
        actorId: params.pharmacistUserId,
        actorRole: Role.PHARMACY,
        action: params.isOutOfStock
          ? "PHARMACY_ITEM_MARKED_OUT_OF_STOCK"
          : "PHARMACY_ITEM_RESTOCKED",
        entityType: "Prescription",
        entityId: prescription.id,
        metadata: {
          hospitalId: params.hospitalId,
          itemId: targetItem.id,
          medicineName: targetItem.medicineName,
          isOutOfStock: params.isOutOfStock,
          outOfStockCount,
        },
      },
    });

    return {
      prescriptionId: prescription.id,
      itemId: targetItem.id,
      medicineName: targetItem.medicineName,
      isOutOfStock: params.isOutOfStock,
      outOfStockCount,
    };
  });
}

export async function dispensePrescriptionOrder(params: {
  prescriptionId: string;
  hospitalId: string;
  pharmacistUserId: string;
}): Promise<{
  prescriptionId: string;
  dispensedItemsCount: number;
  notReceivedItemsCount: number;
  prescriptionStatus: "DISPENSED";
  dispensedAt: string;
}> {
  return prisma.$transaction(async (tx) => {
    // Strictly scoped to pharmacist's assigned hospitalId (cross-hospital IDOR prevention)
    const prescription = await tx.prescription.findFirst({
      where: {
        id: params.prescriptionId,
        hospitalId: params.hospitalId,
      },
      include: {
        items: {
          select: {
            id: true,
            isOutOfStock: true,
            isDispensed: true,
          },
        },
      },
    });

    if (!prescription) {
      throw new Error("PRESCRIPTION_NOT_FOUND");
    }

    if (prescription.status === PrescriptionStatus.DISPENSED) {
      throw new Error("ALREADY_FULLY_DISPENSED");
    }

    const notReceivedItemsCount = prescription.items.filter(
      (i) => i.isOutOfStock
    ).length;

    const now = new Date();
    // Dispense all in-stock medicines; force out-of-stock items undispensed so History shows "Did Not Dispense" and Patient sees "Not Received"
    const updatedItems = await tx.prescriptionItem.updateMany({
      where: {
        prescriptionId: prescription.id,
        isOutOfStock: false,
        isDispensed: false,
      },
      data: {
        isDispensed: true,
        dispensedAt: now,
        dispensedById: params.pharmacistUserId,
      },
    });

    if (notReceivedItemsCount > 0) {
      await tx.prescriptionItem.updateMany({
        where: {
          prescriptionId: prescription.id,
          isOutOfStock: true,
        },
        data: {
          isDispensed: false,
          dispensedAt: null,
          dispensedById: null,
        },
      });
    }

    await tx.prescription.update({
      where: { id: prescription.id },
      data: { status: PrescriptionStatus.DISPENSED },
    });

    await tx.auditLog.create({
      data: {
        actorId: params.pharmacistUserId,
        actorRole: Role.PHARMACY,
        action: "PHARMACY_ORDER_DISPENSED",
        entityType: "Prescription",
        entityId: prescription.id,
        metadata: {
          hospitalId: params.hospitalId,
          dispensedItemsCount: updatedItems.count,
          notReceivedItemsCount,
        },
      },
    });

    return {
      prescriptionId: prescription.id,
      dispensedItemsCount: updatedItems.count,
      notReceivedItemsCount,
      prescriptionStatus: "DISPENSED",
      dispensedAt: now.toISOString(),
    };
  });
}
