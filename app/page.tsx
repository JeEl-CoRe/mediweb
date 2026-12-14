import * as React from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  ClipboardList,
  MapPin,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { AuthPanel } from "@/components/auth/auth-panel";

const PORTAL_HIGHLIGHTS = [
  {
    title: "Patient Portal",
    description:
      "Discover connected hospitals within 30 km, book doctors or beds, and track records.",
    icon: UserRound,
  },
  {
    title: "Doctor Portal",
    description:
      "Manage consultations, inspect full clinical history, and send prescriptions to pharmacy.",
    icon: Stethoscope,
  },
  {
    title: "Receptionist Portal",
    description:
      "Triage incoming doctor and bed bookings, manage live status, and upload reports.",
    icon: ClipboardList,
  },
  {
    title: "Pharmacy Portal",
    description:
      "Receive doctor-issued medicine lists instantly and track dispensing per item.",
    icon: Pill,
  },
] as const;

export default function HomePage(): React.JSX.Element {
  const showDemoAccounts = process.env.NODE_ENV !== "production";

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-base text-copy-primary">
      {/* Subtle technical radial glow using design tokens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-40 size-[480px] rounded-full bg-brand/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 size-[420px] rounded-full bg-ai/10 blur-3xl"
      />

      {/* Top Navigation Bar */}
      <header className="relative z-10 border-b border-surface-border/80 bg-base/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
              <Activity className="size-5" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-copy-primary">
                MediWeb HMC
              </span>
              <p className="font-mono text-[10px] text-copy-muted">
                HOSPITAL MANAGEMENT OS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-copy-muted">
            <span className="hidden items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3 py-1.5 md:inline-flex">
              <MapPin className="size-3.5 text-brand" />
              30 km Connected Network
            </span>
            <span className="hidden items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3 py-1.5 lg:inline-flex">
              <ShieldCheck className="size-3.5 text-state-success" />
              Strict 4-Role RBAC
            </span>
            <Link
              href="/connect-hospital"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand/40 bg-accent-dim px-3.5 py-1.5 font-medium text-brand transition-colors hover:bg-brand/20"
            >
              <Building2 className="size-3.5" />
              Connect Hospital
            </Link>
          </div>
        </div>
      </header>

      {/* Unified Split Hero + Auth Workspace */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-10 px-6 py-10 lg:grid-cols-12 lg:gap-12 lg:py-12">
        {/* Left: Minimal Landing Overview */}
        <section className="space-y-7 lg:col-span-7">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-xl border border-brand/30 bg-accent-dim px-3 py-1 text-xs font-medium text-brand">
              <span className="size-1.5 rounded-full bg-brand" />
              One Platform · Four Strictly Isolated Interfaces
            </div>

            <h1 className="text-3xl font-semibold tracking-tight text-copy-primary sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Connected hospital care,{" "}
              <span className="text-brand">secured by role.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-copy-secondary sm:text-base">
              Search partner hospitals within 30 km, book doctors or beds,
              coordinate front-desk triage, issue prescriptions, and dispense
              medicines — with every user strictly locked to their verified
              workspace.
            </p>
          </div>

          {/* 2x2 Role Portal Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PORTAL_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-surface-border bg-surface/90 p-4 transition-colors hover:border-subtle-border"
                >
                  <div className="mb-2.5 flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-xl border border-surface-border bg-elevated text-brand">
                      <Icon className="size-4" />
                    </div>
                    <h2 className="text-sm font-semibold text-copy-primary">
                      {item.title}
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-copy-muted">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Technical Security Strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-surface-border pt-5 font-mono text-[11px] text-copy-muted">
            <span>SCRYPT HASHING</span>
            <span className="text-copy-faint">·</span>
            <span>DB-BACKED SESSIONS</span>
            <span className="text-copy-faint">·</span>
            <span>INVITE-CODE STAFF RBAC</span>
            <span className="text-copy-faint">·</span>
            <span>AUDIT LOGGING</span>
          </div>
        </section>

        {/* Right: Embedded Login / Register Auth Card */}
        <section className="w-full max-w-md justify-self-center lg:col-span-5 lg:justify-self-end">
          <React.Suspense
            fallback={
              <div className="h-[460px] w-full animate-pulse rounded-2xl border border-surface-border bg-surface" />
            }
          >
            <AuthPanel showDemoAccounts={showDemoAccounts} />
          </React.Suspense>
        </section>
      </main>
    </div>
  );
}
