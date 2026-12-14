import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { submitHospitalForReview } from "@/lib/services/hospital-connect";
import { connectHospitalSchema } from "@/lib/validators/hospital";
import { validateLicenseImageFile } from "@/lib/validators/license-image";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`connect-hospital:${ip}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many hospital onboarding submissions. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Submit hospital details and license photo as multipart/form-data." },
      { status: 400 }
    );
  }

  const rawPayload = formData.get("payload");
  const licenseEntry = formData.get("licensePhoto");

  if (typeof rawPayload !== "string") {
    return NextResponse.json(
      { error: "Missing hospital details payload." },
      { status: 400 }
    );
  }

  if (!(licenseEntry instanceof File)) {
    return NextResponse.json(
      { error: "A clear photo of your medical or hospital license is required." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawPayload);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload in form submission." },
      { status: 400 }
    );
  }

  const parsed = connectHospitalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid hospital details",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  let validatedImage;
  try {
    validatedImage = await validateLicenseImageFile(licenseEntry);
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Invalid license photo file.",
      },
      { status: 400 }
    );
  }

  try {
    const result = await submitHospitalForReview(parsed.data, validatedImage);
    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "GEOCODE_FAILED") {
      return NextResponse.json(
        {
          code: "GEOCODE_FAILED",
          error:
            "Could not automatically locate this address via OpenStreetMap. Please enter latitude and longitude manually below.",
        },
        { status: 422 }
      );
    }

    console.error("Connect hospital error:", error);
    return NextResponse.json(
      { error: "Unable to submit hospital application right now." },
      { status: 500 }
    );
  }
}
