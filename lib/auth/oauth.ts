import { createHash } from "node:crypto";
import type { OAuthProvider } from "@/lib/generated/prisma/client";

export type OAuthProviderSlug = "google" | "facebook";

export interface OAuthProfile {
  provider: OAuthProvider;
  providerAccountId: string;
  email: string;
  name: string;
}

export interface OAuthProviderConfig {
  slug: OAuthProviderSlug;
  prismaProvider: OAuthProvider;
  label: string;
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
  usePkce: boolean;
}

export function isOAuthProviderSlug(value: string): value is OAuthProviderSlug {
  return value === "google" || value === "facebook";
}

export function getAppBaseUrl(request: Request): string {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/+$/, "");
  }
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export function getOAuthProviderConfig(
  slug: OAuthProviderSlug
): OAuthProviderConfig | null {
  if (slug === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
    if (!clientId || !clientSecret) return null;
    return {
      slug,
      prismaProvider: "GOOGLE",
      label: "Google",
      clientId,
      clientSecret,
      authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      scopes: ["openid", "email", "profile"],
      usePkce: true,
    };
  }

  const clientId = process.env.FACEBOOK_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.FACEBOOK_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) return null;
  return {
    slug,
    prismaProvider: "FACEBOOK",
    label: "Facebook",
    clientId,
    clientSecret,
    authorizeUrl: "https://www.facebook.com/v20.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v20.0/oauth/access_token",
    scopes: ["email", "public_profile"],
    usePkce: false,
  };
}

export function createPkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function buildAuthorizationUrl(
  config: OAuthProviderConfig,
  redirectUri: string,
  state: string,
  codeVerifier?: string
): string {
  const url = new URL(config.authorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.scopes.join(" "));
  url.searchParams.set("state", state);

  if (config.usePkce && codeVerifier) {
    url.searchParams.set("code_challenge", createPkceChallenge(codeVerifier));
    url.searchParams.set("code_challenge_method", "S256");
  }

  return url.toString();
}

export async function exchangeCodeForProfile(
  config: OAuthProviderConfig,
  code: string,
  redirectUri: string,
  codeVerifier?: string
): Promise<OAuthProfile> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  if (config.usePkce && codeVerifier) {
    body.set("code_verifier", codeVerifier);
  }

  const tokenRes = await fetch(config.tokenUrl, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  if (!tokenRes.ok) {
    throw new Error(`OAuth token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  const accessToken = tokenData.access_token;
  if (!accessToken) {
    throw new Error("OAuth provider did not return an access token");
  }

  if (config.slug === "google") {
    const profileRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!profileRes.ok) throw new Error("Failed to fetch Google profile");
    const data = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!data.sub || !data.email || data.email_verified === false) {
      throw new Error("Google account must have a verified email");
    }
    return {
      provider: "GOOGLE",
      providerAccountId: data.sub,
      email: data.email.trim().toLowerCase(),
      name: data.name?.trim() || data.email.split("@")[0],
    };
  }

  const fbUrl = new URL("https://graph.facebook.com/me");
  fbUrl.searchParams.set("fields", "id,name,email");
  fbUrl.searchParams.set("access_token", accessToken);
  const fbRes = await fetch(fbUrl.toString());
  if (!fbRes.ok) throw new Error("Failed to fetch Facebook profile");
  const fbData = (await fbRes.json()) as {
    id?: string;
    name?: string;
    email?: string;
  };
  if (!fbData.id || !fbData.email) {
    throw new Error("Facebook account must grant email permission");
  }

  return {
    provider: "FACEBOOK",
    providerAccountId: fbData.id,
    email: fbData.email.trim().toLowerCase(),
    name: fbData.name?.trim() || fbData.email.split("@")[0],
  };
}
