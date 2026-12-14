import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { updateHospitalBedById } from "@/lib/services/receptionist-beds";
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
      { error: parsed.error.issues[0]?.message ?? "Invalid bed category input" },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const category = await updateHospitalBedById({
      bedId: id,
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json({ category }, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "BED_NOT_FOUND") {
      return NextResponse.json(
        { error: "Bed category not found in your hospital." },
        { status: 404 }
      );
    }
    if (error instanceof Error && error.message === "INVALID_BED_COUNTS") {
      return NextResponse.json(
        {
          error:
            "Occupied + Maintenance beds cannot exceed Total beds for this category.",
        },
        { status: 400 }
      );
    }

    console.error("Update receptionist bed category error:", error);
    return NextResponse.json(
      { error: "Unable to update bed category right now." },
      { status: 500 }
    );
  }
}
