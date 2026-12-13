import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";

export async function GET(): Promise<NextResponse> {
  const guard = await requireApiRole();
  if (!guard.ok) return guard.response;

  return NextResponse.json({ user: guard.user }, { status: 200 });
}
