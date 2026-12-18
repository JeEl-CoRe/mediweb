import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { saveAppointmentPatientVitals } from "@/lib/services/receptionist-appointments";
import { savePatientVitalsSchema } from "@/lib/validators/receptionist";

export async function PUT(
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

  const parsed = savePatientVitalsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid vital signs. BP and Weight are required.",
      },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const result = await saveAppointmentPatientVitals({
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
      if (error.message === "VITALS_DOCTOR_ONLY") {
        return NextResponse.json(
          {
            error:
              "Vital signs can only be recorded for doctor consultation appointments.",
          },
          { status: 400 }
        );
      }
    }

    console.error("Save patient vitals error:", error);
    return NextResponse.json(
      { error: "Unable to save patient vital signs right now." },
      { status: 500 }
    );
  }
}
