import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { updateHospitalBed } from "@/lib/services/receptionist-beds";
import { updateBedPriceSchema } from "@/lib/validators/bed";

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

  const parsed = updateBedPriceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid bed price input" },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const bed = await updateHospitalBed({
      bedId: id,
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json({ bed }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "BED_NOT_FOUND") {
      return NextResponse.json(
        { error: "Bed not found in your hospital." },
        { status: 404 }
      );
    }

    console.error("Update receptionist bed price error:", error);
    return NextResponse.json(
      { error: "Unable to update bed price right now." },
      { status: 500 }
    );
  }
}
