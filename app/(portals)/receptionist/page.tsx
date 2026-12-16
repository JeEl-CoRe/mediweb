import * as React from "react";
import { AppointmentQueue } from "@/components/receptionist/appointment-queue";
import { computeAvailableBedCount } from "@/lib/beds";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { listHospitalAppointments } from "@/lib/services/receptionist-appointments";

async function ReceptionistQueueContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  const hospitalId = user.hospitalId ?? "__none__";

  const [hospitalBeds, activeCodes, appointments] = await Promise.all([
    prisma.bed.findMany({
      where: { hospitalId },
      select: {
        totalCount: true,
        occupiedCount: true,
        maintenanceCount: true,
      },
    }),
    prisma.hospitalInviteCode.count({
      where: { hospitalId, isActive: true },
    }),
    user.hospitalId
      ? listHospitalAppointments(user.hospitalId)
      : Promise.resolve([]),
  ]);

  const availableBeds = hospitalBeds.reduce(
    (sum, bed) => sum + computeAvailableBedCount(bed),
    0
  );

  return (
    <AppointmentQueue
      initialAppointments={appointments}
      initialAvailableBeds={availableBeds}
      initialActiveCodes={activeCodes}
      receptionistName={user.name}
    />
  );
}

export default function ReceptionistPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistQueueContent />
    </React.Suspense>
  );
}
