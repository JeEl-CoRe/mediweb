import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { setPrescriptionItemOutOfStock } from "@/lib/services/pharmacy-prescriptions";
import { toggleOutOfStockSchema } from "@/lib/validators/pharmacy";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["PHARMACY"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Pharmacy account is not linked to a hospital." },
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

  const parsed = toggleOutOfStockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid out-of-stock flag" },
      { status: 400 }
    );
  }

  const { id, itemId } = await context.params;

  try {
    const result = await setPrescriptionItemOutOfStock({
      prescriptionId: id,
      itemId,
      hospitalId: guard.user.hospitalId,
      pharmacistUserId: guard.user.id,
      isOutOfStock: parsed.data.isOutOfStock,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (
        error.message === "PRESCRIPTION_NOT_FOUND" ||
        error.message === "ITEM_NOT_FOUND"
      ) {
        return NextResponse.json(
          { error: "Medicine item not found in your hospital." },
          { status: 404 }
        );
      }
      if (error.message === "ALREADY_FULLY_DISPENSED") {
        return NextResponse.json(
          { error: "Cannot change stock status on a completed order." },
          { status: 409 }
        );
      }
    }

    console.error("Pharmacy out-of-stock toggle error:", error);
    return NextResponse.json(
      { error: "Unable to update medicine stock status right now." },
      { status: 500 }
    );
  }
}
