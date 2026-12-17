import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { updateHospitalAppointmentStatus } from "@/lib/services/receptionist-appointments";
import { updateAppointmentStatusSchema } from "@/lib/validators/receptionist";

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

  const parsed = updateAppointmentStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid status update" },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const result = await updateHospitalAppointmentStatus({
      appointmentId: id,
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "APPOINTMENT_NOT_FOUND") {
        return NextResponse.json(
          { error: "Appointment not found in your hospital." },
          { status: 404 }
        );
      }
      if (error.message === "INVALID_STATUS_TRANSITION") {
        return NextResponse.json(
          {
            error:
              "Receptionists can only accept or reject pending requests. Consultations are marked completed by the doctor.",
          },
          { status: 409 }
        );
      }
      if (error.message === "BED_ALREADY_OCCUPIED") {
        return NextResponse.json(
          {
            error:
              "Cannot accept this bed booking because the bed is already occupied or under maintenance.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Update appointment status error:", error);
    return NextResponse.json(
      { error: "Unable to update appointment status right now." },
      { status: 500 }
    );
  }
}
