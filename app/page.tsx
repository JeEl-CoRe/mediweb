import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Activity, Building2 } from "lucide-react";
import { AuthPanel } from "@/components/auth/auth-panel";

export default function HomePage(): React.JSX.Element {
  const showDemoAccounts = process.env.NODE_ENV !== "production";

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-br from-[#F0F9FF] via-[#E6F4F1] to-[#E7F2FF] text-copy-primary">
      {/* Stitch Ambient Mesh Depth + Faded Doctor Consultation Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
      >
        <Image
          src="/images/doctor-landing-bg.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-35 mix-blend-multiply"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#F0F9FF]/60 via-[#E6F4F1]/45 to-[#F0F9FF]/75" />
        <div className="absolute -top-24 left-1/4 h-[520px] w-[520px] rounded-full bg-[#0D9488]/20 blur-3xl" />
        <div className="absolute top-1/3 right-1/4 h-[460px] w-[460px] rounded-full bg-[#0284C7]/15 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-[560px] w-[560px] rounded-full bg-[#10B981]/20 blur-3xl" />
      </div>

      {/* Stitch Clear Frosted Top Navigation */}
      <header className="glass-header sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F]"
          >
            <div className="flex size-10 items-center justify-center rounded-2xl border border-white/40 bg-[#00685F]/90 text-white shadow-md shadow-[#00685F]/20 backdrop-blur-md">
              <Activity className="size-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[16px] font-bold leading-tight text-[#0F172A]">
                MediWeb HMC
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Hospital Management OS
              </span>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/connect-hospital"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/90 bg-white/55 px-4 py-2 text-sm font-bold text-[#00685F] shadow-sm shadow-[#00685F]/5 backdrop-blur-xl transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F]"
            >
              <Building2 className="size-4" />
              <span>Connect Hospital</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Stitch Centered Clear-Glass Hero & Auth Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-8 px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {/* Centered Editorial Hero */}
        <section className="flex max-w-2xl flex-col items-center gap-4 text-center">
          <h1 className="editorial-display text-balance">
            Connected hospital care{" "}
            <span className="italic text-[#00685F]">
              Less waiting, more Healing.
            </span>
          </h1>

          <p className="max-w-prose text-pretty text-base leading-relaxed text-[#475569]">
            Built around patients first — discover nearby connected hospitals,
            book doctors or beds in minutes, and track reports and prescriptions
            in one calm workspace.
          </p>
        </section>

        {/* Centered Full Clear Glass Sign In & Sign Up Card */}
        <section className="w-full max-w-lg">
          <React.Suspense
            fallback={
              <div className="glass-card h-[480px] w-full animate-pulse" />
            }
          >
            <AuthPanel showDemoAccounts={showDemoAccounts} />
          </React.Suspense>
        </section>
      </main>
    </div>
  );
}
