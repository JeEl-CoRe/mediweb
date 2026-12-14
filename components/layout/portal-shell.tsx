"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  Pill,
  ShieldCheck,
  Stethoscope,
  Upload,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { type AppRole, ROLE_LABELS } from "@/lib/auth/constants";
import {
  PORTAL_NAV_BY_ROLE,
  type PortalNavIcon,
} from "@/lib/navigation/portal-nav";

export interface PortalShellUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  hospitalName: string | null;
}

interface PortalShellProps {
  user: PortalShellUser;
  children: React.ReactNode;
}

const ICON_MAP: Record<PortalNavIcon, React.ComponentType<{ className?: string }>> = {
  compass: Compass,
  calendar: Calendar,
  "file-text": FileText,
  pill: Pill,
  stethoscope: Stethoscope,
  users: Users,
  "clipboard-list": ClipboardList,
  upload: Upload,
  building: Building2,
  history: History,
  "shield-check": ShieldCheck,
  "check-circle": CheckCircle2,
  "layout-dashboard": LayoutDashboard,
  "bed-double": BedDouble,
};

export function PortalShell({
  user,
  children,
}: PortalShellProps): React.JSX.Element {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = PORTAL_NAV_BY_ROLE[user.role];
  const activeItem =
    navItems.find((item) => item.href === pathname) ??
    navItems.find(
      (item) =>
        item.href !== `/${user.role.toLowerCase()}` &&
        pathname.startsWith(`${item.href}/`)
    ) ??
    navItems[0];

  function renderNavLinks(onNavigate?: () => void): React.JSX.Element {
    return (
      <nav aria-label={`${ROLE_LABELS[user.role]} navigation`} className="space-y-1">
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const isRoot = item.href === `/${user.role.toLowerCase()}`;
          const isActive = isRoot
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "border-brand/30 bg-accent-dim text-brand"
                  : "border-transparent text-copy-secondary hover:border-surface-border hover:bg-elevated hover:text-copy-primary"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen bg-base text-copy-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-surface-border bg-surface lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-surface-border px-5">
          <div className="flex size-8 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
            <Activity className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-copy-primary">
              MediWeb HMC
            </p>
            <p className="font-mono text-[10px] font-medium text-brand">
              {ROLE_LABELS[user.role].toUpperCase()} PORTAL
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavLinks()}
        </div>

        <div className="border-t border-surface-border p-4">
          <div className="rounded-xl border border-surface-border bg-elevated p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium text-state-success">
              <ShieldCheck className="size-3.5 shrink-0" />
              <span>Strict Role Isolation</span>
            </div>
            <p className="mt-1 truncate text-xs font-medium text-copy-primary">
              {user.hospitalName ?? "30 km Hospital Network"}
            </p>
            <p className="truncate font-mono text-[10px] text-copy-muted">
              {user.email}
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-base/80 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-surface-border bg-surface">
            <div className="flex h-16 items-center justify-between border-b border-surface-border px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
                  <Activity className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-copy-primary">
                    MediWeb HMC
                  </p>
                  <p className="font-mono text-[10px] text-brand">
                    {ROLE_LABELS[user.role].toUpperCase()} PORTAL
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-copy-muted hover:bg-elevated hover:text-copy-primary"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-surface-border bg-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-surface-border bg-elevated p-2 text-copy-secondary hover:text-copy-primary lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-copy-primary sm:text-base">
                {activeItem.label}
              </h1>
              <p className="hidden truncate text-xs text-copy-muted sm:block">
                {activeItem.description}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {user.hospitalName && (
              <span className="hidden items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3 py-1.5 text-xs text-copy-secondary md:inline-flex">
                <Building2 className="size-3.5 text-brand" />
                <span className="max-w-[180px] truncate">{user.hospitalName}</span>
              </span>
            )}
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium text-copy-primary">{user.name}</p>
              <p className="font-mono text-[10px] text-brand">
                {ROLE_LABELS[user.role].toUpperCase()}
              </p>
            </div>
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
