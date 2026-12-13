import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { hashPassword, hashToken } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { clearSessionCookie } from "@/lib/auth/session";
import { resetPasswordSchema } from "@/lib/validators/auth";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`reset-password:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reset attempts. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid reset input" },
      { status: 400 }
    );
  }

  const tokenHash = hashToken(parsed.data.token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: {
      user: { select: { id: true, role: true, isActive: true } },
    },
  });

  if (
    !record ||
    record.usedAt !== null ||
    record.expiresAt <= new Date() ||
    !record.user.isActive
  ) {
    return NextResponse.json(
      { error: "This reset link is invalid or has expired." },
      { status: 400 }
    );
  }

  const newPasswordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (consumed.count !== 1) {
      throw new Error("TOKEN_ALREADY_USED");
    }

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash: newPasswordHash },
    });

    // Global session revocation after password reset
    await tx.session.deleteMany({
      where: { userId: record.userId },
    });

    await tx.auditLog.create({
      data: {
        actorId: record.user.id,
        actorRole: record.user.role,
        action: "PASSWORD_RESET_COMPLETED",
        entityType: "User",
        entityId: record.user.id,
        metadata: { ip, sessionsRevoked: true },
      },
    });
  });

  const response = NextResponse.json(
    { ok: true, message: "Password updated successfully. Please sign in." },
    { status: 200 }
  );
  clearSessionCookie(response);
  return response;
}
