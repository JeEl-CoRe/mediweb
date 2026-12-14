import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { getHospitalPatientHistory } from "@/lib/services/receptionist-patients";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const { id } = await context.params;
  const history = await getHospitalPatientHistory(guard.user.hospitalId, id);

  if (!history) {
    return NextResponse.json(
      { error: "Patient record not found in your hospital." },
      { status: 404 }
    );
  }

  return NextResponse.json(history, { status: 200 });
}
