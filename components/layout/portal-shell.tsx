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
  UserRound,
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
  "user-round": UserRound,
};

export function PortalShell({
  user,
  children,
}: PortalShellProps): React.JSX.Element {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = PORTAL_NAV_BY_ROLE[user.role];
  const rootHref = `/${user.role.toLowerCase()}`;

  function isRouteActive(href: string): boolean {
    const isRoot = href === rootHref;
    return isRoot
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="relative flex min-h-screen flex-col text-copy-primary">
      {/* Stitch Sticky Clear-Glass Top Navigation */}
      <header className="glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand + Portal Identity */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="inline-flex size-10 items-center justify-center rounded-full border border-white/80 bg-white/40 text-[#0F172A] backdrop-blur-md transition-colors hover:bg-white/70 lg:hidden"
            >
              <Menu className="size-4" />
            </button>

            <Link
              href={rootHref}
              className="flex items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F]"
            >
              <div className="flex size-10 items-center justify-center rounded-2xl border border-white/40 bg-[#00685F]/90 text-white shadow-md shadow-[#00685F]/20 backdrop-blur-md">
                <Activity className="size-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-[15px] font-bold leading-tight text-[#0F172A]">
                  MediWeb HMC
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#003732]">
                  {ROLE_LABELS[user.role]} Portal
                </span>
              </div>
            </Link>
          </div>

          {/* Center Frosted Navigation Pills (Desktop) */}
          <nav
            aria-label={`${ROLE_LABELS[user.role]} navigation`}
            className="hidden items-center gap-1 rounded-full border border-white/75 bg-white/25 p-1 shadow-sm shadow-[#00685F]/5 backdrop-blur-lg lg:flex"
          >
            {navItems.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 ${
                    active
                      ? "bg-white/75 text-[#0F172A] shadow-sm ring-1 ring-white/90"
                      : "text-[#475569] hover:bg-white/40 hover:text-[#0F172A]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Hospital Pill, Profile & Sign Out */}
          <div className="flex items-center gap-2.5">
            {user.hospitalName && (
              <span className="hidden items-center gap-1.5 rounded-full border border-white/80 bg-white/35 px-3 py-1.5 text-xs font-bold text-[#475569] backdrop-blur-md xl:inline-flex">
                <Building2 className="size-3.5 text-[#00685F]" />
                <span className="max-w-[180px] truncate">{user.hospitalName}</span>
              </span>
            )}
            {user.role === "PATIENT" ? (
              <Link
                href="/patient/profile"
                className="hidden flex-col items-end rounded-xl px-2 py-1 transition-colors hover:bg-white/45 sm:flex"
              >
                <span className="text-sm font-bold leading-tight text-[#0F172A]">
                  {user.name}
                </span>
                <span className="text-xs font-bold text-[#003732]">
                  {ROLE_LABELS[user.role]}
                </span>
              </Link>
            ) : (
              <div className="hidden flex-col items-end sm:flex">
                <span className="text-sm font-bold leading-tight text-[#0F172A]">
                  {user.name}
                </span>
                <span className="text-xs font-bold text-[#003732]">
                  {ROLE_LABELS[user.role]}
                </span>
              </div>
            )}
            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Frosted Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/25 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-white/80 bg-white/85 shadow-2xl backdrop-blur-2xl">
            <div className="flex h-16 items-center justify-between border-b border-white/80 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-2xl bg-[#00685F] text-white shadow-md shadow-[#00685F]/20">
                  <Activity className="size-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">MediWeb HMC</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#003732]">
                    {ROLE_LABELS[user.role]} Portal
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-2 text-[#475569] transition-colors hover:bg-white/70 hover:text-[#0F172A]"
              >
                <X className="size-5" />
              </button>
            </div>

            <nav
              aria-label={`${ROLE_LABELS[user.role]} mobile navigation`}
              className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4"
            >
              {navItems.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-sm font-bold transition-all ${
                      active
                        ? "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732] shadow-sm"
                        : "border-transparent text-[#475569] hover:border-white/80 hover:bg-white/60 hover:text-[#0F172A]"
                    }`}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-white/80 p-4">
              <div className="rounded-2xl border border-white/80 bg-[#E6F4F1]/60 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#00685F]">
                  <ShieldCheck className="size-3.5 shrink-0" />
                  <span>Strict Role Isolation</span>
                </div>
                <p className="mt-1 truncate text-xs font-bold text-[#0F172A]">
                  {user.hospitalName ?? "30 km Hospital Network"}
                </p>
                <p className="truncate font-mono text-[11px] text-[#475569]">
                  {user.email}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
        {children}
      </main>

      {/* Minimal Frosted Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 border-t border-white/60 px-4 py-5 text-xs text-[#475569] sm:px-6 lg:px-8">
        <span>
          MediWeb HMC · {user.hospitalName ?? "30 km Connected Hospital Network"}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#00685F]">
          <ShieldCheck className="size-3.5" />
          Strict {ROLE_LABELS[user.role]} Isolation
        </span>
      </footer>
    </div>
  );
}
