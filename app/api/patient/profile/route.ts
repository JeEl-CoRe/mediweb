import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  getPatientAboutMeProfile,
  updatePatientAboutMeProfile,
} from "@/lib/services/patient-profile";
import { updatePatientProfileSchema } from "@/lib/validators/patient-profile";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const profile = await getPatientAboutMeProfile(guard.user.id);
  if (!profile) {
    return NextResponse.json({ error: "Patient account not found" }, { status: 404 });
  }

  return NextResponse.json({ profile }, { status: 200 });
}

export async function PUT(request: Request): Promise<NextResponse> {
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
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updatePatientProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid profile information",
      },
      { status: 400 }
    );
  }

  try {
    const profile = await updatePatientAboutMeProfile({
      patientUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json({ profile }, { status: 200 });
  } catch (error: unknown) {
    console.error("Update patient profile error:", error);
    return NextResponse.json(
      { error: "Unable to save your profile right now." },
      { status: 500 }
    );
  }
}
