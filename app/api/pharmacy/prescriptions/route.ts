import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import {
  listPharmacyPrescriptions,
  type PharmacyView,
} from "@/lib/services/pharmacy-prescriptions";

export async function GET(request: Request): Promise<NextResponse> {
  const guard = await requireApiRole(["PHARMACY"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Pharmacy account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawView = searchParams.get("view");
  const view: PharmacyView =
    rawView === "history" || rawView === "all" ? rawView : "queue";

  const result = await listPharmacyPrescriptions({
    hospitalId: guard.user.hospitalId,
    view,
  });

  return NextResponse.json(result, { status: 200 });
}
