import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  createPatientAppointment,
  listPatientAppointments,
} from "@/lib/services/patient-appointments";
import { createAppointmentSchema } from "@/lib/validators/appointment";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const appointments = await listPatientAppointments(guard.user.id);
  return NextResponse.json({ appointments }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = createAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid appointment details",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const appointment = await createPatientAppointment(
      guard.user.id,
      parsed.data
    );
    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "HOSPITAL_UNAVAILABLE") {
        return NextResponse.json(
          { error: "Selected hospital is not available for booking." },
          { status: 404 }
        );
      }
      if (error.message === "DOCTOR_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected doctor does not belong to this hospital." },
          { status: 400 }
        );
      }
      if (error.message === "BED_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected bed does not belong to this hospital." },
          { status: 400 }
        );
      }
      if (error.message === "BED_NOT_AVAILABLE") {
        return NextResponse.json(
          { error: "Selected bed is currently unavailable. Choose another bed." },
          { status: 400 }
        );
      }
      if (error.message === "INVALID_SCHEDULE_DATE") {
        return NextResponse.json(
          { error: "Invalid appointment date/time." },
          { status: 400 }
        );
      }
    }

    console.error("Create appointment error:", error);
    return NextResponse.json(
      { error: "Unable to book appointment right now." },
      { status: 500 }
    );
  }
}
