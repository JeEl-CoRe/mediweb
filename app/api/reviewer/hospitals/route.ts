import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listHospitalsForReview } from "@/lib/services/hospital-review";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

export async function GET(request: Request): Promise<NextResponse> {
  const guard = await requireApiRole(["REVIEWER", "ADMIN"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const rawStatus = searchParams.get("status");

  let status: HospitalApprovalStatus | undefined;
  if (
    rawStatus === HospitalApprovalStatus.PENDING_REVIEW ||
    rawStatus === HospitalApprovalStatus.APPROVED ||
    rawStatus === HospitalApprovalStatus.REJECTED
  ) {
    status = rawStatus;
  }

  const hospitals = await listHospitalsForReview(status);
  return NextResponse.json({ hospitals }, { status: 200 });
}
