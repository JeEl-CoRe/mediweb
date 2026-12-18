import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { type AppRole, ROLE_HOME_PATH } from "@/lib/auth/constants";
import { verifySameOrigin } from "@/lib/auth/csrf";
import { hashPassword } from "@/lib/auth/password";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createDbSession } from "@/lib/auth/session";
import { mergeMatchingWalkInsIntoAppUser } from "@/lib/services/patient-identity";
import { getPatientAboutMeProfile } from "@/lib/services/patient-profile";
import { registerSchema } from "@/lib/validators/auth";
import { Prisma, StaffDepartment } from "@/lib/generated/prisma/client";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`register:${ip}`, 15, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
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

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message ?? "Invalid registration input",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists" },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(data.password);

  try {
    const createdUser = await prisma.$transaction(async (tx) => {
      let hospitalId: string | null = null;
      let hospitalName: string | null = null;

      if (data.role !== "PATIENT") {
        const invite = await tx.hospitalInviteCode.findUnique({
          where: { code: data.inviteCode! },
          include: { hospital: { select: { id: true, name: true, isConnected: true } } },
        });

        if (
          !invite ||
          !invite.isActive ||
          !invite.hospital.isConnected ||
          invite.role !== data.role ||
          (invite.expiresAt && invite.expiresAt <= new Date()) ||
          invite.usedCount >= invite.maxUses
        ) {
          throw new Error("INVALID_INVITE_CODE");
        }

        // Atomic conditional increment prevents race conditions on maxUses
        const updated = await tx.hospitalInviteCode.updateMany({
          where: {
            id: invite.id,
            isActive: true,
            usedCount: { lt: invite.maxUses },
          },
          data: { usedCount: { increment: 1 } },
        });

        if (updated.count !== 1) {
          throw new Error("INVALID_INVITE_CODE");
        }

        hospitalId = invite.hospital.id;
        hospitalName = invite.hospital.name;
      }

      const user = await tx.user.create({
        data: {
          email: data.email,
          passwordHash,
          name: data.name,
          phone: data.phone || null,
          role: data.role,
        },
      });

      if (data.role === "PATIENT") {
        await tx.patientProfile.create({
          data: { userId: user.id },
        });
        await mergeMatchingWalkInsIntoAppUser(tx, {
          appUserId: user.id,
          name: data.name,
          phone: data.phone || null,
        });
      } else if (data.role === "DOCTOR" && hospitalId) {
        await tx.doctorProfile.create({
          data: {
            userId: user.id,
            hospitalId,
            specialization: data.specialization!,
            qualification: data.qualification!,
            licenseNumber: data.licenseNumber!,
            consultationFee: data.consultationFee ?? 500,
            availableDays: ["MON", "TUE", "WED", "THU", "FRI"],
            availableSlots: ["09:30", "11:00", "14:00", "16:00"],
          },
        });
      } else if (
        (data.role === "RECEPTIONIST" || data.role === "PHARMACY") &&
        hospitalId
      ) {
        await tx.staffProfile.create({
          data: {
            userId: user.id,
            hospitalId,
            department:
              data.role === "RECEPTIONIST"
                ? StaffDepartment.RECEPTION
                : StaffDepartment.PHARMACY,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorRole: user.role,
          action: "USER_REGISTERED",
          entityType: "User",
          entityId: user.id,
          metadata: {
            role: user.role,
            hospitalId,
            viaInviteCode: data.role !== "PATIENT",
          },
        },
      });

      return { user, hospitalId, hospitalName };
    });

    const role = createdUser.user.role as AppRole;
    const session = await createDbSession(createdUser.user.id, role, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    let redirectTo = ROLE_HOME_PATH[role];
    if (role === "PATIENT") {
      const profile = await getPatientAboutMeProfile(createdUser.user.id);
      if (!profile?.isComplete) {
        redirectTo = "/patient/profile?setup=1";
      }
    }

    const response = NextResponse.json(
      {
        user: {
          id: createdUser.user.id,
          email: createdUser.user.email,
          name: createdUser.user.name,
          role,
          hospitalId: createdUser.hospitalId,
          hospitalName: createdUser.hospitalName,
        },
        redirectTo,
      },
      { status: 201 }
    );

    attachSessionCookie(response, session.cookieValue, session.expiresAt);
    return response;
  } catch (error: unknown) {
    if (error instanceof Error && error.message === "INVALID_INVITE_CODE") {
      return NextResponse.json(
        {
          error:
            "Invalid, expired, or role-mismatched hospital invite code. Contact your hospital administrator.",
        },
        { status: 403 }
      );
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email or medical license number is already registered" },
        { status: 409 }
      );
    }

    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to complete registration right now" },
      { status: 500 }
    );
  }
}
