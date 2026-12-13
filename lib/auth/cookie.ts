import { type AppRole, isAppRole } from "./constants";

export interface VerifiedCookiePayload {
  rawToken: string;
  role: AppRole;
  expiresAtMs: number;
}

const encoder = new TextEncoder();

function getSigningSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET environment variable must be set (at least 32 characters) in production."
    );
  }
  return "hmc-dev-fallback-session-secret-change-in-env-32chars";
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLength));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSigningSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function computeHmac(message: string): Promise<string> {
  const key = await importHmacKey();
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message)
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

async function verifyHmac(
  message: string,
  signatureB64Url: string
): Promise<boolean> {
  const signatureBytes = base64UrlToBytes(signatureB64Url);
  if (!signatureBytes) return false;

  const key = await importHmacKey();
  const copy = new Uint8Array(signatureBytes.length);
  copy.set(signatureBytes);

  return crypto.subtle.verify(
    "HMAC",
    key,
    copy,
    encoder.encode(message)
  );
}

export async function signSessionCookie(
  rawToken: string,
  role: AppRole,
  expiresAtMs: number
): Promise<string> {
  const payload = `${rawToken}.${role}.${expiresAtMs}`;
  const sig = await computeHmac(payload);
  return `${payload}.${sig}`;
}

export async function verifySessionCookie(
  cookieValue: string
): Promise<VerifiedCookiePayload | null> {
  const parts = cookieValue.split(".");
  if (parts.length !== 4) return null;

  const [rawToken, role, expStr, sig] = parts;
  if (!rawToken || rawToken.length < 16 || !isAppRole(role)) {
    return null;
  }

  const expiresAtMs = Number(expStr);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
    return null;
  }

  const payload = `${rawToken}.${role}.${expStr}`;
  const valid = await verifyHmac(payload, sig);
  if (!valid) return null;

  return { rawToken, role, expiresAtMs };
}

export async function signJsonPayload(data: object): Promise<string> {
  const encoded = bytesToBase64Url(encoder.encode(JSON.stringify(data)));
  const sig = await computeHmac(encoded);
  return `${encoded}.${sig}`;
}

export async function verifyJsonPayload<T>(signed: string): Promise<T | null> {
  const dotIndex = signed.lastIndexOf(".");
  if (dotIndex <= 0) return null;

  const encoded = signed.slice(0, dotIndex);
  const sig = signed.slice(dotIndex + 1);
  const valid = await verifyHmac(encoded, sig);
  if (!valid) return null;

  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return null;

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}
