import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_TTL_MS,
} from "@/lib/auth/constants";
import { signJsonPayload } from "@/lib/auth/cookie";
import {
  buildAuthorizationUrl,
  getAppBaseUrl,
  getOAuthProviderConfig,
  isOAuthProviderSlug,
} from "@/lib/auth/oauth";
import { generateSecureToken } from "@/lib/auth/password";

interface OAuthStatePayload {
  provider: string;
  state: string;
  codeVerifier?: string;
  exp: number;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
): Promise<NextResponse> {
  const { provider } = await context.params;
  const slug = provider.toLowerCase();
  const baseUrl = getAppBaseUrl(request);

  if (!isOAuthProviderSlug(slug)) {
    return NextResponse.redirect(`${baseUrl}/?oauthError=unsupported_provider`);
  }

  const config = getOAuthProviderConfig(slug);
  if (!config) {
    return NextResponse.redirect(
      `${baseUrl}/?oauthError=${encodeURIComponent(`${slug}_not_configured`)}`
    );
  }

  const state = generateSecureToken(24);
  const codeVerifier = config.usePkce ? generateSecureToken(32) : undefined;
  const redirectUri = `${baseUrl}/api/auth/oauth/${slug}/callback`;
  const authorizeUrl = buildAuthorizationUrl(
    config,
    redirectUri,
    state,
    codeVerifier
  );

  const payload: OAuthStatePayload = {
    provider: slug,
    state,
    codeVerifier,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };

  const signedState = await signJsonPayload(payload);
  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, signedState, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });

  return response;
}
