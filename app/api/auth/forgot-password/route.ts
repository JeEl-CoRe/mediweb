import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { PASSWORD_RESET_TTL_MS } from "@/lib/auth/constants";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { getAppBaseUrl } from "@/lib/auth/oauth";
import { generateSecureToken, hashToken } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { forgotPasswordSchema } from "@/lib/validators/auth";

const GENERIC_SUCCESS_MESSAGE =
  "If an account exists for that email, password reset instructions have been issued.";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`forgot-password:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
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

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid email address" },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return NextResponse.json(
      { ok: true, message: GENERIC_SUCCESS_MESSAGE },
      { status: 200 }
    );
  }

  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await tx.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: user.role,
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user.id,
        metadata: { ip },
      },
    });
  });

  const resetUrl = `${getAppBaseUrl(request)}/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (process.env.NODE_ENV !== "production") {
    console.info(`[HMC Auth Dev] Password reset link for ${user.email}: ${resetUrl}`);
  }

  return NextResponse.json(
    {
      ok: true,
      message: GENERIC_SUCCESS_MESSAGE,
      ...(process.env.NODE_ENV === "development" ? { devResetUrl: resetUrl } : {}),
    },
    { status: 200 }
  );
}
