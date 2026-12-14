import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { getDoctorPatientHistory } from "@/lib/services/doctor-patients";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const history = await getDoctorPatientHistory({
    doctorProfileId: guard.user.doctorProfileId,
    doctorUserId: guard.user.id,
    hospitalId: guard.user.hospitalId,
    patientId: id,
  });

  if (!history) {
    return NextResponse.json(
      { error: "Patient record not found in your practice." },
      { status: 404 }
    );
  }

  return NextResponse.json(history, { status: 200 });
}
