export type PublicAppRole = "PATIENT" | "DOCTOR" | "RECEPTIONIST" | "PHARMACY";
export type InternalAppRole = "REVIEWER" | "ADMIN";
export type AppRole = PublicAppRole | InternalAppRole;

export const PUBLIC_APP_ROLES: readonly PublicAppRole[] = [
  "PATIENT",
  "DOCTOR",
  "RECEPTIONIST",
  "PHARMACY",
] as const;

export const APP_ROLES: readonly AppRole[] = [
  "PATIENT",
  "DOCTOR",
  "RECEPTIONIST",
  "PHARMACY",
  "REVIEWER",
  "ADMIN",
] as const;

export const SESSION_COOKIE_NAME = "hmc_session";
export const OAUTH_STATE_COOKIE_NAME = "hmc_oauth_state";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const ROLE_HOME_PATH: Record<AppRole, string> = {
  PATIENT: "/patient",
  DOCTOR: "/doctor",
  RECEPTIONIST: "/receptionist",
  PHARMACY: "/pharmacy",
  REVIEWER: "/reviewer",
  ADMIN: "/admin",
};

export const ROLE_LABELS: Record<AppRole, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  RECEPTIONIST: "Receptionist",
  PHARMACY: "Pharmacy",
  REVIEWER: "Reviewer",
  ADMIN: "Admin",
};

export const PORTAL_ROUTE_RULES: ReadonlyArray<{
  prefix: string;
  role: AppRole;
}> = [
  { prefix: "/patient", role: "PATIENT" },
  { prefix: "/doctor", role: "DOCTOR" },
  { prefix: "/receptionist", role: "RECEPTIONIST" },
  { prefix: "/pharmacy", role: "PHARMACY" },
  { prefix: "/reviewer", role: "REVIEWER" },
  { prefix: "/admin", role: "ADMIN" },
];

export function isAppRole(value: string): value is AppRole {
  return (APP_ROLES as readonly string[]).includes(value);
}

export function getRequiredRoleForPath(pathname: string): AppRole | null {
  for (const rule of PORTAL_ROUTE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)) {
      return rule.role;
    }
  }
  return null;
}
