import { io } from "next/cache";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  type AppRole,
  ROLE_HOME_PATH,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "./constants";
import { signSessionCookie, verifySessionCookie } from "./cookie";
import { generateSecureToken, hashToken } from "./password";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: AppRole;
  hospitalId: string | null;
  hospitalName: string | null;
  doctorProfileId: string | null;
  staffDepartment: "RECEPTION" | "PHARMACY" | null;
  patientProfileId: string | null;
  sessionId: string;
  redirectTo: string;
}

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export interface CreatedSession {
  cookieValue: string;
  expiresAt: Date;
  sessionId: string;
}

export async function createDbSession(
  userId: string,
  role: AppRole,
  meta: SessionMetadata = {}
): Promise<CreatedSession> {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const session = await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    },
  });

  const cookieValue = await signSessionCookie(
    rawToken,
    role,
    expiresAt.getTime()
  );

  return {
    cookieValue,
    expiresAt,
    sessionId: session.id,
  };
}

export function attachSessionCookie(
  response: NextResponse,
  cookieValue: string,
  expiresAt: Date
): void {
  response.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function resolveSessionFromCookieValue(
  cookieValue: string | undefined
): Promise<AuthenticatedUser | null> {
  if (!cookieValue) return null;

  const verifiedCookie = await verifySessionCookie(cookieValue);
  if (!verifiedCookie) return null;

  const tokenHash = hashToken(verifiedCookie.rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          patientProfile: { select: { id: true } },
          doctorProfile: {
            select: {
              id: true,
              hospitalId: true,
              hospital: { select: { name: true } },
            },
          },
          staffProfile: {
            select: {
              department: true,
              hospitalId: true,
              hospital: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt <= new Date() || !session.user.isActive) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  const dbRole = session.user.role as AppRole;
  // Guard against stale role claims if an admin changed the user's role
  if (dbRole !== verifiedCookie.role) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  const hospitalId =
    session.user.doctorProfile?.hospitalId ??
    session.user.staffProfile?.hospitalId ??
    null;

  const hospitalName =
    session.user.doctorProfile?.hospital.name ??
    session.user.staffProfile?.hospital.name ??
    null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    phone: session.user.phone,
    role: dbRole,
    hospitalId,
    hospitalName,
    doctorProfileId: session.user.doctorProfile?.id ?? null,
    staffDepartment: session.user.staffProfile?.department ?? null,
    patientProfileId: session.user.patientProfile?.id ?? null,
    sessionId: session.id,
    redirectTo: ROLE_HOME_PATH[dbRole],
  };
}

export async function getVerifiedSession(): Promise<AuthenticatedUser | null> {
  await io();
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveSessionFromCookieValue(cookieValue);
}

export async function revokeCurrentSession(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const user = await resolveSessionFromCookieValue(cookieValue);
  if (user) {
    await prisma.session.delete({ where: { id: user.sessionId } }).catch(() => {});
  }
  return user;
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
