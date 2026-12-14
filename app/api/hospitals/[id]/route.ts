import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { getApprovedHospitalDetail } from "@/lib/services/patient-discovery";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const hospital = await getApprovedHospitalDetail(id);

  if (!hospital) {
    return NextResponse.json(
      { error: "Connected hospital not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ hospital }, { status: 200 });
}
