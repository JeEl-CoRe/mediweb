import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { type AppRole, ROLE_HOME_PATH } from "@/lib/auth/constants";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { runDummyPasswordCheck, verifyPassword } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createDbSession } from "@/lib/auth/session";
import { getPatientAboutMeProfile } from "@/lib/services/patient-profile";
import { loginSchema } from "@/lib/validators/auth";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait before trying again." },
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid credentials format" },
      { status: 400 }
    );
  }

  const { email: identifier, password } = parsed.data;
  const isInternalUsername = identifier.startsWith("/me.");

  const user = await prisma.user.findUnique({
    where: isInternalUsername ? { username: identifier } : { email: identifier },
    include: {
      doctorProfile: {
        select: { hospitalId: true, hospital: { select: { name: true } } },
      },
      staffProfile: {
        select: { hospitalId: true, hospital: { select: { name: true } } },
      },
    },
  });

  if (!user || !user.passwordHash) {
    await runDummyPasswordCheck(password);
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  if (!user.isActive) {
    return NextResponse.json(
      { error: "This account has been deactivated. Contact support." },
      { status: 403 }
    );
  }

  const role = user.role as AppRole;
  const session = await createDbSession(user.id, role, {
    ipAddress: ip,
    userAgent: request.headers.get("user-agent") ?? undefined,
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "Session",
      entityId: session.sessionId,
      metadata: { ip },
    },
  });

  const hospitalId =
    user.doctorProfile?.hospitalId ?? user.staffProfile?.hospitalId ?? null;
  const hospitalName =
    user.doctorProfile?.hospital.name ?? user.staffProfile?.hospital.name ?? null;

  let redirectTo = ROLE_HOME_PATH[role];
  if (role === "PATIENT") {
    const profile = await getPatientAboutMeProfile(user.id);
    if (!profile?.isComplete) {
      redirectTo = "/patient/profile?setup=1";
    }
  }

  const response = NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
        hospitalId,
        hospitalName,
      },
      redirectTo,
    },
    { status: 200 }
  );

  attachSessionCookie(response, session.cookieValue, session.expiresAt);
  return response;
}
