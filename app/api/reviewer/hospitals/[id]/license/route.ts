import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { getHospitalLicenseImage } from "@/lib/services/hospital-review";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole(["REVIEWER", "ADMIN"]);
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const doc = await getHospitalLicenseImage(id);

  if (!doc) {
    return NextResponse.json(
      { error: "License photo not found or already purged after review." },
      { status: 404 }
    );
  }

  const body = new Uint8Array(doc.imageData.byteLength);
  body.set(doc.imageData);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": `inline; filename="${doc.fileName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store, private, max-age=0",
    },
  });
}
