import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  type AppRole,
  OAUTH_STATE_COOKIE_NAME,
  ROLE_HOME_PATH,
} from "@/lib/auth/constants";
import { verifyJsonPayload } from "@/lib/auth/cookie";
import {
  exchangeCodeForProfile,
  getAppBaseUrl,
  getOAuthProviderConfig,
  isOAuthProviderSlug,
} from "@/lib/auth/oauth";
import { getClientIp } from "@/lib/auth/rate-limit";
import { attachSessionCookie, createDbSession } from "@/lib/auth/session";
import { mergeMatchingWalkInsIntoAppUser } from "@/lib/services/patient-identity";
import { getPatientAboutMeProfile } from "@/lib/services/patient-profile";
import { Role } from "@/lib/generated/prisma/client";

interface OAuthStatePayload {
  provider: string;
  state: string;
  codeVerifier?: string;
  exp: number;
}

function redirectWithOAuthError(baseUrl: string, reason: string): NextResponse {
  const response = NextResponse.redirect(
    `${baseUrl}/?oauthError=${encodeURIComponent(reason)}`
  );
  response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  return response;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
): Promise<NextResponse> {
  const { provider } = await context.params;
  const slug = provider.toLowerCase();
  const baseUrl = getAppBaseUrl(request);

  if (!isOAuthProviderSlug(slug)) {
    return redirectWithOAuthError(baseUrl, "unsupported_provider");
  }

  const config = getOAuthProviderConfig(slug);
  if (!config) {
    return redirectWithOAuthError(baseUrl, `${slug}_not_configured`);
  }

  const url = new URL(request.url);
  const errorParam = url.searchParams.get("error");
  if (errorParam) {
    return redirectWithOAuthError(baseUrl, "oauth_cancelled");
  }

  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  if (!code || !stateParam) {
    return redirectWithOAuthError(baseUrl, "missing_oauth_params");
  }

  const cookieStore = await cookies();
  const signedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  const parsedState = signedState
    ? await verifyJsonPayload<OAuthStatePayload>(signedState)
    : null;

  if (
    !parsedState ||
    parsedState.provider !== slug ||
    parsedState.state !== stateParam ||
    parsedState.exp <= Date.now()
  ) {
    return redirectWithOAuthError(baseUrl, "invalid_oauth_state");
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/oauth/${slug}/callback`;
    const profile = await exchangeCodeForProfile(
      config,
      code,
      redirectUri,
      parsedState.codeVerifier
    );

    const user = await prisma.$transaction(async (tx) => {
      const existingOAuth = await tx.oAuthAccount.findUnique({
        where: {
          provider_providerAccountId: {
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
          },
        },
        include: { user: true },
      });

      if (existingOAuth) {
        return existingOAuth.user;
      }

      const existingByEmail = await tx.user.findUnique({
        where: { email: profile.email },
      });

      if (existingByEmail) {
        await tx.oAuthAccount.create({
          data: {
            userId: existingByEmail.id,
            provider: profile.provider,
            providerAccountId: profile.providerAccountId,
          },
        });
        return existingByEmail;
      }

      // Social signups always default to PATIENT to preserve strict staff invite-code RBAC
      const created = await tx.user.create({
        data: {
          email: profile.email,
          name: profile.name,
          role: Role.PATIENT,
          patientProfile: { create: {} },
          oauthAccounts: {
            create: {
              provider: profile.provider,
              providerAccountId: profile.providerAccountId,
            },
          },
        },
      });

      await mergeMatchingWalkInsIntoAppUser(tx, {
        appUserId: created.id,
        name: created.name,
        phone: null,
      });

      await tx.auditLog.create({
        data: {
          actorId: created.id,
          actorRole: created.role,
          action: "USER_OAUTH_REGISTERED",
          entityType: "User",
          entityId: created.id,
          metadata: { provider: profile.provider },
        },
      });

      return created;
    });

    if (!user.isActive) {
      return redirectWithOAuthError(baseUrl, "account_deactivated");
    }

    const role = user.role as AppRole;
    const ip = getClientIp(request);
    const session = await createDbSession(user.id, role, {
      ipAddress: ip,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: user.role,
        action: "USER_OAUTH_LOGIN",
        entityType: "Session",
        entityId: session.sessionId,
        metadata: { provider: profile.provider, ip },
      },
    });

    let targetPath = ROLE_HOME_PATH[role];
    if (role === "PATIENT") {
      const profile = await getPatientAboutMeProfile(user.id);
      if (!profile?.isComplete) {
        targetPath = "/patient/profile?setup=1";
      }
    }

    const response = NextResponse.redirect(`${baseUrl}${targetPath}`);
    attachSessionCookie(response, session.cookieValue, session.expiresAt);
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return response;
  } catch (err: unknown) {
    console.error("OAuth callback error:", err);
    return redirectWithOAuthError(baseUrl, "oauth_exchange_failed");
  }
}
