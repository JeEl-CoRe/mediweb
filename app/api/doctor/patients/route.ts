import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listDoctorPatients } from "@/lib/services/doctor-patients";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  const patients = await listDoctorPatients({
    doctorProfileId: guard.user.doctorProfileId,
    doctorUserId: guard.user.id,
    hospitalId: guard.user.hospitalId,
  });

  return NextResponse.json({ patients }, { status: 200 });
}
