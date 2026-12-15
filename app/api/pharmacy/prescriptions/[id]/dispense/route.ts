import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { dispensePrescriptionOrder } from "@/lib/services/pharmacy-prescriptions";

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

  const guard = await requireApiRole(["PHARMACY"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Pharmacy account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const result = await dispensePrescriptionOrder({
      prescriptionId: id,
      hospitalId: guard.user.hospitalId,
      pharmacistUserId: guard.user.id,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "PRESCRIPTION_NOT_FOUND") {
        return NextResponse.json(
          { error: "Prescription order not found in your hospital." },
          { status: 404 }
        );
      }
      if (error.message === "ALREADY_FULLY_DISPENSED") {
        return NextResponse.json(
          { error: "This prescription order has already been dispensed." },
          { status: 409 }
        );
      }
      if (error.message === "HAS_OUT_OF_STOCK_ITEMS") {
        return NextResponse.json(
          {
            error:
              "Cannot dispense this order while one or more medicines are ticked as Out of Stock.",
          },
          { status: 409 }
        );
      }
    }

    console.error("Pharmacy dispense order error:", error);
    return NextResponse.json(
      { error: "Unable to dispense this order right now." },
      { status: 500 }
    );
  }
}
