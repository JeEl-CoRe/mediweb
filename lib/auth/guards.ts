import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { type AppRole } from "./constants";
import { type AuthenticatedUser, getVerifiedSession } from "./session";

/**
 * Layer 2 RBAC Guard — Server Components & Portal Layouts.
 * Verifies active PostgreSQL session + exact role on every render.
 */
export async function requireRole(
  requiredRole: AppRole
): Promise<AuthenticatedUser> {
  const user = await getVerifiedSession();

  if (!user) {
    redirect("/");
  }

  if (user.role !== requiredRole) {
    redirect("/unauthorized");
  }

  return user;
}

export type ApiGuardResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse };

/**
 * Layer 3 RBAC Guard — API Route Handlers.
 * Verifies active PostgreSQL session and allowed roles before any logic runs.
 */
export async function requireApiRole(
  allowedRoles?: readonly AppRole[]
): Promise<ApiGuardResult> {
  const user = await getVerifiedSession();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: insufficient role permissions" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
