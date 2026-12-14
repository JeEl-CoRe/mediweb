import * as React from "react";
import Link from "next/link";
import { Activity, ArrowLeft, MapPin, ShieldCheck } from "lucide-react";
import { ConnectHospitalForm } from "@/components/hospital/connect-hospital-form";

export default function ConnectHospitalPage(): React.JSX.Element {
  return (
    <div className="min-h-screen bg-base text-copy-primary">
      <header className="border-b border-surface-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
              <Activity className="size-5" />
            </div>
            <div>
              <span className="text-sm font-semibold text-copy-primary">
                MediWeb HMC
              </span>
              <p className="font-mono text-[10px] text-copy-muted">
                HOSPITAL NETWORK ONBOARDING
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3 py-1.5 text-xs font-medium text-copy-secondary transition-colors hover:border-subtle-border hover:text-copy-primary"
          >
            <ArrowLeft className="size-3.5" />
            Back to Sign In
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-accent-dim px-3 py-1 text-xs font-medium text-brand">
              <MapPin className="size-3.5" />
              Auto-indexed for 30 km Patient Discovery
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3 py-1 text-xs text-copy-muted">
              <ShieldCheck className="size-3.5 text-state-success" />
              Manual License Verification · Photo Auto-Deleted After Review
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-copy-primary sm:text-3xl">
            Connect Your Hospital to MediWeb HMC
          </h1>
          <p className="max-w-2xl text-sm text-copy-muted">
            Submit your medical license photo, hospital address, specialties,
            and bed inventory. Once manually verified, your hospital joins the
            30 km network and receives role-scoped staff invite codes.
          </p>
        </div>

        <ConnectHospitalForm />
      </main>
    </div>
  );
}
