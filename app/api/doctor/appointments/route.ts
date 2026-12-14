import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listDoctorAppointments } from "@/lib/services/doctor-appointments";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  const result = await listDoctorAppointments({
    doctorProfileId: guard.user.doctorProfileId,
    doctorUserId: guard.user.id,
    hospitalId: guard.user.hospitalId,
  });

  return NextResponse.json(result, { status: 200 });
}
