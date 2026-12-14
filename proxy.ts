import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  getRequiredRoleForPath,
  ROLE_HOME_PATH,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/constants";
import { verifySessionCookie } from "@/lib/auth/cookie";

const AUTH_ENTRY_PATHS = new Set([
  "/",
  "/login",
  "/register",
  "/me.reviewer",
  "/me.admin",
]);

/**
 * Layer 1 RBAC Guard (Next.js 16 proxy.ts)
 * Enforces signed session verification and strict role prefix isolation before rendering.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const requiredRole = getRequiredRoleForPath(pathname);
  const isAuthEntry = AUTH_ENTRY_PATHS.has(pathname);

  if (!requiredRole && !isAuthEntry) {
    return NextResponse.next();
  }

  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const verified = rawCookie ? await verifySessionCookie(rawCookie) : null;

  // Protected role portal routes
  if (requiredRole) {
    if (!verified) {
      const loginUrl = new URL("/", request.url);
      loginUrl.searchParams.set("next", pathname);
      const response = NextResponse.redirect(loginUrl);
      if (rawCookie) {
        response.cookies.delete(SESSION_COOKIE_NAME);
      }
      return response;
    }

    if (verified.role !== requiredRole) {
      return NextResponse.redirect(
        new URL(ROLE_HOME_PATH[verified.role], request.url)
      );
    }

    return NextResponse.next();
  }

  // Redirect already-authenticated users away from login/register landing straight to their role dashboard
  if (isAuthEntry && verified) {
    return NextResponse.redirect(
      new URL(ROLE_HOME_PATH[verified.role], request.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/register",
    "/me.reviewer",
    "/me.admin",
    "/patient/:path*",
    "/doctor/:path*",
    "/receptionist/:path*",
    "/pharmacy/:path*",
    "/reviewer/:path*",
    "/admin/:path*",
  ],
};
