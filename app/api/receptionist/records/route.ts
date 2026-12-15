import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  createHospitalUploadedRecord,
  verifyHospitalRecordTarget,
} from "@/lib/services/receptionist-records";
import { validateAndStoreMedicalFile } from "@/lib/storage";
import { uploadRecordSchema } from "@/lib/validators/receptionist";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Submit record metadata and file as multipart/form-data." },
      { status: 400 }
    );
  }

  const rawPayload = formData.get("payload");
  const fileEntry = formData.get("file");

  if (typeof rawPayload !== "string") {
    return NextResponse.json(
      { error: "Missing record metadata payload." },
      { status: 400 }
    );
  }

  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Select a PDF, JPEG, PNG, or WebP file to upload." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawPayload);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = uploadRecordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid record details" },
      { status: 400 }
    );
  }

  // Verify patient & optional appointment belong to this hospital BEFORE writing any file to storage
  try {
    await verifyHospitalRecordTarget({
      hospitalId: guard.user.hospitalId,
      patientId: parsed.data.patientId,
      appointmentId: parsed.data.appointmentId,
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "PATIENT_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected patient does not belong to your hospital." },
          { status: 404 }
        );
      }
      if (error.message === "APPOINTMENT_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          {
            error:
              "Selected appointment does not match this patient and hospital.",
          },
          { status: 400 }
        );
      }
    }
    throw error;
  }

  let storedFile;
  try {
    storedFile = await validateAndStoreMedicalFile(fileEntry);
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Invalid file attachment.",
      },
      { status: 400 }
    );
  }

  try {
    const record = await createHospitalUploadedRecord({
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
      storedFile,
    });
    return NextResponse.json({ record }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === "PATIENT_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected patient does not belong to your hospital." },
          { status: 404 }
        );
      }
      if (error.message === "APPOINTMENT_NOT_IN_HOSPITAL") {
        return NextResponse.json(
          { error: "Selected appointment does not match this patient and hospital." },
          { status: 400 }
        );
      }
    }

    console.error("Upload hospital record error:", error);
    return NextResponse.json(
      { error: "Unable to save uploaded record right now." },
      { status: 500 }
    );
  }
}
