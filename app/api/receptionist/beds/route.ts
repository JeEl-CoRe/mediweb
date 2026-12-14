import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { requireApiRole } from "@/lib/auth/guards";
import {
  listHospitalBedCategories,
  upsertHospitalBedCategory,
} from "@/lib/services/receptionist-beds";
import { upsertBedCategorySchema } from "@/lib/validators/bed";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole(["RECEPTIONIST"]);
  if (!guard.ok) return guard.response;

  if (!guard.user.hospitalId) {
    return NextResponse.json(
      { error: "Receptionist account is not linked to a hospital." },
      { status: 400 }
    );
  }

  const categories = await listHospitalBedCategories(guard.user.hospitalId);
  return NextResponse.json({ categories }, { status: 200 });
}

export async function PUT(request: Request): Promise<NextResponse> {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const parsed = upsertBedCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid bed category input" },
      { status: 400 }
    );
  }

  try {
    const category = await upsertHospitalBedCategory({
      hospitalId: guard.user.hospitalId,
      receptionistUserId: guard.user.id,
      input: parsed.data,
    });
    return NextResponse.json({ category }, { status: 200 });
  } catch (error: unknown) {
    console.error("Upsert receptionist bed category error:", error);
    return NextResponse.json(
      { error: "Unable to save bed category right now." },
      { status: 500 }
    );
  }
}
