import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  createHospitalBed,
  listHospitalBeds,
} from "@/lib/services/receptionist-beds";
import { createDoctorBedSchema } from "@/lib/validators/bed";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const beds = await listHospitalBeds(guard.user.hospitalId);
  return NextResponse.json({ beds }, { status: 200 });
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

  const parsed = createDoctorBedSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid bed details" },
      { status: 400 }
    );
  }

  try {
    const bed = await createHospitalBed({
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json({ bed }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "DUPLICATE_BED_NUMBER") {
      return NextResponse.json(
        { error: "A bed with this bed number already exists at your hospital." },
        { status: 409 }
      );
    }

    console.error("Create receptionist bed error:", error);
    return NextResponse.json(
      { error: "Unable to add bed right now." },
      { status: 500 }
    );
  }
}
