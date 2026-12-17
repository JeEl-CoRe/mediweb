import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { computeAvailableBedCount } from "@/lib/beds";
import { prisma } from "@/lib/db";
import {
  createManualWalkInAppointment,
  listHospitalAppointments,
  listHospitalDoctors,
} from "@/lib/services/receptionist-appointments";
import { createManualAppointmentSchema } from "@/lib/validators/receptionist";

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
  const [appointments, doctors, hospitalBeds] = await Promise.all([
    listHospitalAppointments(hospitalId),
    listHospitalDoctors(hospitalId),
    prisma.bed.findMany({
      where: { hospitalId },
      select: {
        totalCount: true,
        occupiedCount: true,
        maintenanceCount: true,
      },
    }),
  ]);

  const availableBeds = hospitalBeds.reduce(
    (sum, bed) => sum + computeAvailableBedCount(bed),
    0
  );

  return NextResponse.json(
    {
      appointments,
      doctors,
      summary: {
        availableBeds,
      },
    },
    { status: 200 }
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = createManualAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please fill in patient name, phone number, and reason.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await createManualWalkInAppointment({
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "INVALID_PHONE") {
        return NextResponse.json(
          { error: "Enter a valid phone number with at least 7 digits." },
          { status: 400 }
        );
      }
      if (error.message === "DOCTOR_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected doctor is not active at your hospital." },
          { status: 404 }
        );
      }
    }

    console.error("Receptionist walk-in appointment error:", error);
    return NextResponse.json(
      { error: "Unable to create walk-in appointment right now." },
      { status: 500 }
    );
  }
}
