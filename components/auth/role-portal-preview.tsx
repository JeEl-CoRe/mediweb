import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CheckCircle2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import {
  PUBLIC_APP_ROLES,
  type AppRole,
  ROLE_HOME_PATH,
  ROLE_LABELS,
} from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LogoutButton } from "./logout-button";

interface RolePortalPreviewProps {
  role: AppRole;
  subtitle: string;
  capabilities: readonly string[];
}

async function RolePortalContent({
  role,
  subtitle,
  capabilities,
}: RolePortalPreviewProps): Promise<React.JSX.Element> {
  const user = await requireRole(role);
  const restrictedRoles = PUBLIC_APP_ROLES.filter((r) => r !== role);

  return (
    <div className="min-h-screen bg-soft-ice text-copy-primary">
      <header className="border-b border-surface-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
              <Activity className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-copy-primary">
                  MediWeb HMC
                </span>
                <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[11px] font-medium text-brand">
                  {ROLE_LABELS[role].toUpperCase()} PORTAL
                </span>
              </div>
              <p className="text-xs text-copy-muted">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-copy-primary">{user.name}</p>
              <p className="font-mono text-[11px] text-copy-muted">
                {user.email}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-2xl border border-surface-border bg-surface py-5 ring-0">
            <CardHeader className="px-5 pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-copy-muted">
                <ShieldCheck className="size-4 text-state-success" />
                Verified Identity
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <p className="text-base font-semibold text-copy-primary">
                {user.name}
              </p>
              <p className="mt-0.5 font-mono text-xs text-copy-muted">
                Role: {user.role}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-surface-border bg-surface py-5 ring-0">
            <CardHeader className="px-5 pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-copy-muted">
                <Building2 className="size-4 text-brand" />
                Hospital Affiliation
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <p className="text-base font-semibold text-copy-primary">
                {user.hospitalName ?? "Multi-Hospital Network (30 km Search)"}
              </p>
              <p className="mt-0.5 font-mono text-xs text-copy-muted">
                {user.hospitalId
                  ? `Scoped ID: ${user.hospitalId.slice(0, 12)}...`
                  : "Public Patient Discovery Scope"}
              </p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-surface-border bg-surface py-5 ring-0">
            <CardHeader className="px-5 pb-2">
              <CardTitle className="flex items-center gap-2 text-xs font-medium text-copy-muted">
                <Lock className="size-4 text-ai-text" />
                Session &amp; RBAC Status
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5">
              <p className="text-base font-semibold text-state-success">
                DB-Verified Active
              </p>
              <p className="mt-0.5 font-mono text-xs text-copy-muted">
                4-Layer Isolation Enforced
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
            <CardHeader className="px-6 pb-3">
              <CardTitle className="text-base font-semibold text-copy-primary">
                {ROLE_LABELS[role]} Workspace Capabilities
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 px-6">
              {capabilities.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2.5 text-xs text-copy-secondary"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span>{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
            <CardHeader className="px-6 pb-3">
              <CardTitle className="text-base font-semibold text-copy-primary">
                Strict Cross-Role Isolation Check
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-6">
              <p className="text-xs text-copy-muted">
                Attempting to open any other role&apos;s portal is blocked at the
                edge (`proxy.ts`) and server layout layers, redirecting you back
                to{" "}
                <span className="font-mono text-brand">
                  {ROLE_HOME_PATH[role]}
                </span>
                .
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {restrictedRoles.map((otherRole) => (
                  <Link
                    key={otherRole}
                    href={ROLE_HOME_PATH[otherRole]}
                    prefetch={false}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-elevated px-3 py-2.5 text-xs font-medium text-copy-secondary transition-colors hover:border-state-warning/50 hover:text-state-warning"
                  >
                    <span>Test {ROLE_LABELS[otherRole]}</span>
                    <Lock className="size-3.5" />
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export function RolePortalPreview(
  props: RolePortalPreviewProps
): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-soft-ice text-sm text-copy-muted">
          Loading {ROLE_LABELS[props.role]} workspace...
        </div>
      }
    >
      <RolePortalContent {...props} />
    </React.Suspense>
  );
}
