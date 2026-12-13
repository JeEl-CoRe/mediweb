import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { clearSessionCookie, revokeCurrentSession } from "@/lib/auth/session";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const revokedUser = await revokeCurrentSession();

  if (revokedUser) {
    await prisma.auditLog
      .create({
        data: {
          actorId: revokedUser.id,
          actorRole: revokedUser.role,
          action: "USER_LOGOUT",
          entityType: "Session",
          entityId: revokedUser.sessionId,
        },
      })
      .catch(() => {});
  }

  const response = NextResponse.json({ ok: true, redirectTo: "/" }, { status: 200 });
  clearSessionCookie(response);
  return response;
}
