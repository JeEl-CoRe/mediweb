import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { computeAvailableBedCount } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { listHospitalAppointments } from "@/lib/services/receptionist-appointments";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const hospitalId = guard.user.hospitalId;
  const [appointments, hospitalBeds, activeCodes] = await Promise.all([
    listHospitalAppointments(hospitalId),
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
  ]);

  const availableBeds = hospitalBeds.reduce(
    (sum, bed) => sum + computeAvailableBedCount(bed),
    0
  );

  return NextResponse.json(
    {
      appointments,
      summary: {
        availableBeds,
        activeCodes,
      },
    },
    { status: 200 }
  );
}
