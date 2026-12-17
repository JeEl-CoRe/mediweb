import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { completeDoctorAppointment } from "@/lib/services/doctor-appointments";
import { completeAppointmentSchema } from "@/lib/validators/doctor";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  let body: unknown = {};
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload" },
        { status: 400 }
      );
    }
  }

  const parsed = completeAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid completion notes" },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const result = await completeDoctorAppointment({
      appointmentId: id,
      doctorProfileId: guard.user.doctorProfileId,
      doctorUserId: guard.user.id,
      hospitalId: guard.user.hospitalId,
      notes: parsed.data.notes,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "APPOINTMENT_NOT_FOUND") {
        return NextResponse.json(
          { error: "Appointment not found in your practice." },
          { status: 404 }
        );
      }
      if (error.message === "ONLY_ACCEPTED_CAN_COMPLETE") {
        return NextResponse.json(
          {
            error:
              "Only receptionist-accepted appointments can be marked completed.",
          },
          { status: 409 }
        );
      }
      if (error.message === "NOT_CURRENT_QUEUE_PATIENT") {
        return NextResponse.json(
          {
            error:
              "Complete your current active consultation first before advancing to the next waiting patient.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Doctor complete appointment error:", error);
    return NextResponse.json(
      { error: "Unable to complete consultation right now." },
      { status: 500 }
    );
  }
}
