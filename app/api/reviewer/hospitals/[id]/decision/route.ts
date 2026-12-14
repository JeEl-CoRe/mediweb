import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import { decideHospitalApplication } from "@/lib/services/hospital-review";

const decisionSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT"]),
  reviewNotes: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const guard = await requireApiRole(["REVIEWER", "ADMIN"]);
  if (!guard.ok) return guard.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid decision payload" },
      { status: 400 }
    );
  }

  const { id } = await context.params;

  try {
    const result = await decideHospitalApplication({
      hospitalId: id,
      decision: parsed.data.decision,
      reviewNotes: parsed.data.reviewNotes || undefined,
      reviewerId: guard.user.id,
      reviewerRole: guard.user.role,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "HOSPITAL_NOT_FOUND") {
      return NextResponse.json(
        { error: "Hospital application not found" },
        { status: 404 }
      );
    }
    if (error instanceof Error && error.message === "ALREADY_REVIEWED") {
      return NextResponse.json(
        { error: "This hospital application has already been reviewed." },
        { status: 409 }
      );
    }

    console.error("Hospital review decision error:", error);
    return NextResponse.json(
      { error: "Unable to process review decision right now." },
      { status: 500 }
    );
  }
}
