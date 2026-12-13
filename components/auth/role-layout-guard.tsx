import * as React from "react";
import { type AppRole } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/guards";

interface RoleLayoutGuardProps {
  requiredRole: AppRole;
  children: React.ReactNode;
}

async function RoleGuardInner({
  requiredRole,
  children,
}: RoleLayoutGuardProps): Promise<React.JSX.Element> {
  await requireRole(requiredRole);
  return <>{children}</>;
}

export function RoleLayoutGuard({
  requiredRole,
  children,
}: RoleLayoutGuardProps): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base text-sm text-copy-muted">
          Verifying portal access...
        </div>
      }
    >
      <RoleGuardInner requiredRole={requiredRole}>{children}</RoleGuardInner>
    </React.Suspense>
  );
}
