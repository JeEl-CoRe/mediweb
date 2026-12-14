import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { listHospitalPatients } from "@/lib/services/receptionist-patients";

export async function GET(request: Request): Promise<NextResponse> {
  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? undefined;
  const patients = await listHospitalPatients(guard.user.hospitalId, query);

  return NextResponse.json({ patients }, { status: 200 });
}
