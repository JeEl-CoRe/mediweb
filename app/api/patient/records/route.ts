import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listPatientMedicalReports } from "@/lib/services/patient-records";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const reports = await listPatientMedicalReports(guard.user.id);
  return NextResponse.json({ reports }, { status: 200 });
}
