import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { isSafeStoredFilename, readLocalStoredFile } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
): Promise<NextResponse> {
  const guard = await requireApiRole();
  if (!guard.ok) return guard.response;

  const { filename } = await context.params;
  if (!isSafeStoredFilename(filename)) {
    return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
  }

  const fileUrl = `/api/files/${filename}`;

  const [report, prescription] = await Promise.all([
    prisma.medicalReport.findFirst({
      where: { fileUrl },
      select: { patientId: true, hospitalId: true },
    }),
    prisma.prescription.findFirst({
      where: { fileUrl },
      select: { patientId: true, hospitalId: true },
    }),
  ]);

  if (!report && !prescription) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const user = guard.user;
  let authorized = false;

  if (user.role === "ADMIN") {
    authorized = true;
  } else if (user.role === "PATIENT") {
    authorized =
      report?.patientId === user.id || prescription?.patientId === user.id;
  } else if (user.role === "RECEPTIONIST" || user.role === "DOCTOR") {
    authorized =
      Boolean(user.hospitalId) &&
      (report?.hospitalId === user.hospitalId ||
        prescription?.hospitalId === user.hospitalId);
  } else if (user.role === "PHARMACY") {
    // Pharmacy may only inspect prescription attachments from their own hospital
    authorized =
      Boolean(user.hospitalId) && prescription?.hospitalId === user.hospitalId;
  }

  if (!authorized) {
    return NextResponse.json(
      { error: "Forbidden: you do not have access to this medical file." },
      { status: 403 }
    );
  }

  const fileData = await readLocalStoredFile(filename);
  if (!fileData) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const body = new Uint8Array(fileData.bytes.byteLength);
  body.set(fileData.bytes);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": fileData.mimeType,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": `inline; filename="${filename}"`,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
