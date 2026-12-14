import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  createDoctorPrescription,
  listDoctorPrescriptions,
  verifyDoctorPrescriptionTarget,
} from "@/lib/services/doctor-prescriptions";
import {
  validateAndStoreMedicalFile,
  type StoredFileResult,
} from "@/lib/storage";
import { createDoctorPrescriptionSchema } from "@/lib/validators/doctor";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  const prescriptions = await listDoctorPrescriptions({
    doctorUserId: guard.user.id,
    hospitalId: guard.user.hospitalId,
  });

  return NextResponse.json({ prescriptions }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["DOCTOR"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.doctorProfileId || !guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Doctor account is not linked to a hospital profile." },
      { status: 400 }
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  let rawBody: unknown;
  let attachmentFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid multipart form data payload." },
        { status: 400 }
      );
    }

    const payloadEntry = formData.get("payload");
    if (typeof payloadEntry !== "string") {
      return NextResponse.json(
        { error: "Missing prescription payload." },
        { status: 400 }
      );
    }

    try {
      rawBody = JSON.parse(payloadEntry);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON prescription payload." },
        { status: 400 }
      );
    }

    const fileEntry = formData.get("file");
    if (fileEntry instanceof File && fileEntry.size > 0) {
      attachmentFile = fileEntry;
    }
  } else {
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }
  }

  const parsed = createDoctorPrescriptionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid prescription input" },
      { status: 400 }
    );
  }

  // Verify patient & optional appointment ownership BEFORE writing any uploaded file
  let target;
  try {
    target = await verifyDoctorPrescriptionTarget({
      doctorProfileId: guard.user.doctorProfileId,
      doctorUserId: guard.user.id,
      hospitalId: guard.user.hospitalId,
      patientId: parsed.data.patientId,
      appointmentId: parsed.data.appointmentId,
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "PATIENT_NOT_ASSIGNED") {
        return NextResponse.json(
          { error: "Selected patient is not assigned to your practice." },
          { status: 404 }
        );
      }
      if (error.message === "APPOINTMENT_NOT_ASSIGNED") {
        return NextResponse.json(
          { error: "Selected appointment does not match this patient and doctor." },
          { status: 400 }
        );
      }
    }
    throw error;
  }

  let storedFile: StoredFileResult | null = null;
  if (attachmentFile) {
    try {
      storedFile = await validateAndStoreMedicalFile(attachmentFile);
    } catch (err: unknown) {
      return NextResponse.json(
        {
          error:
            err instanceof Error ? err.message : "Invalid prescription attachment.",
        },
        { status: 400 }
      );
    }
  }

  try {
    const prescription = await createDoctorPrescription({
      doctorUserId: guard.user.id,
      doctorProfileId: guard.user.doctorProfileId,
      hospitalId: guard.user.hospitalId,
      patientId: target.patientId,
      appointmentId: target.appointmentId,
      input: parsed.data,
      storedFile,
    });

    return NextResponse.json({ prescription }, { status: 201 });
  } catch (error: unknown) {
    console.error("Create doctor prescription error:", error);
    return NextResponse.json(
      { error: "Unable to issue prescription right now." },
      { status: 500 }
    );
  }
}
