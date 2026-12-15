import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { getDoctorQueuePreview } from "@/lib/services/doctor-queue";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { id: hospitalId } = await context.params;
  const { searchParams } = new URL(request.url);
  const doctorId = (searchParams.get("doctorId") ?? "").trim();
  const dateStr = (searchParams.get("date") ?? "").trim();

  if (!doctorId) {
    return NextResponse.json(
      { error: "doctorId query parameter is required." },
      { status: 400 }
    );
  }

  if (dateStr && !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json(
      { error: "date must be in YYYY-MM-DD format." },
      { status: 400 }
    );
  }

  const queue = await getDoctorQueuePreview({
    hospitalId,
    doctorId,
    dateStr: dateStr || undefined,
  });

  if (!queue) {
    return NextResponse.json(
      { error: "Doctor or connected hospital not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ queue }, { status: 200 });
}
