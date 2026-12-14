import * as React from "react";
import { type AppRole } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/guards";
import { PortalShell } from "./portal-shell";

interface AuthenticatedPortalLayoutProps {
  requiredRole: AppRole;
  children: React.ReactNode;
}

async function VerifiedPortalWrapper({
  requiredRole,
  children,
}: AuthenticatedPortalLayoutProps): Promise<React.JSX.Element> {
  const user = await requireRole(requiredRole);

  return (
    <PortalShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        hospitalName: user.hospitalName,
      }}
    >
      {children}
    </PortalShell>
  );
}

export function AuthenticatedPortalLayout({
  requiredRole,
  children,
}: AuthenticatedPortalLayoutProps): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base text-sm text-copy-muted">
          Verifying portal session...
        </div>
      }
    >
      <VerifiedPortalWrapper requiredRole={requiredRole}>
        {children}
      </VerifiedPortalWrapper>
    </React.Suspense>
  );
}
