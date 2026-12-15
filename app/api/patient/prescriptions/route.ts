import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listPatientPrescriptions } from "@/lib/services/patient-records";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const prescriptions = await listPatientPrescriptions(guard.user.id);
  return NextResponse.json({ prescriptions }, { status: 200 });
}
