import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { cancelPatientAppointment } from "@/lib/services/patient-appointments";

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

  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;

  try {
    const result = await cancelPatientAppointment(id, guard.user.id);
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "APPOINTMENT_NOT_FOUND") {
        return NextResponse.json(
          { error: "Appointment not found" },
          { status: 404 }
        );
      }
      if (error.message === "CANNOT_CANCEL_NON_PENDING") {
        return NextResponse.json(
          {
            error:
              "Only PENDING appointments can be cancelled here. Contact the hospital front desk for confirmed bookings.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Cancel appointment error:", error);
    return NextResponse.json(
      { error: "Unable to cancel appointment right now." },
      { status: 500 }
    );
  }
}
