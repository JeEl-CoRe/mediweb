"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  FileText,
  Phone,
  Pill,
  Search,
  Sparkles,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { HospitalPatientSummary } from "@/lib/services/receptionist-patients";

interface PatientsDirectoryProps {
  initialPatients: HospitalPatientSummary[];
}

type PatientFilterTab = "ALL" | "APP" | "WALKIN" | "REPORTS" | "RX";

export function PatientsDirectory({
  initialPatients,
}: PatientsDirectoryProps): React.JSX.Element {
  const [patients, setPatients] =
    React.useState<HospitalPatientSummary[]>(initialPatients);
  const [tab, setTab] = React.useState<PatientFilterTab>("ALL");
  const [query, setQuery] = React.useState("");

  const syncPatients = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/receptionist/patients", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { patients?: HospitalPatientSummary[] };
    if (data.patients) {
      setPatients(data.patients);
    }
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncPatients,
    intervalMs: 8000,
  });

  const filtered = patients.filter((p) => {
    if (tab === "APP" && !(p.hasAppAccount || p.hasAppVisits)) return false;
    if (tab === "WALKIN" && !p.hasWalkInVisits) return false;
    if (tab === "REPORTS" && p.reportsCount === 0) return false;
    if (tab === "RX" && p.prescriptionsCount === 0) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.phone ?? "").toLowerCase().includes(q) ||
      (p.bloodGroup ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Cardless Floating Search & Horizontal Icon Filter Bar */}
      <div className="space-y-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
          <input
            type="search"
            placeholder="Search hospital patients by name, phone, email, or blood group..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-12 w-full rounded-full border border-white/95 bg-white/85 pr-10 pl-12 text-sm font-medium text-[#0F172A] shadow-md shadow-[#00685F]/8 backdrop-blur-xl placeholder:text-[#64748B] transition-all focus:border-[#00685F]/60 focus:bg-white focus:ring-2 focus:ring-[#00685F]/20 focus:outline-none sm:h-[52px] sm:text-base"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-3.5 z-10 flex size-6 items-center justify-center rounded-full bg-slate-200/80 text-[#475569] transition-colors hover:bg-slate-300/80 hover:text-[#0F172A]"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Outline-Icon Filter Tabs with Bottom Divider Line */}
        <div className="border-b border-slate-300/50">
          <div
            role="tablist"
            aria-label="Hospital patient filters"
            className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-9"
          >
            {(
              [
                {
                  id: "ALL",
                  label: "All Patients",
                  count: patients.length,
                  icon: Sparkles,
                },
                {
                  id: "APP",
                  label: "App Patients",
                  count: patients.filter(
                    (p) => p.hasAppAccount || p.hasAppVisits
                  ).length,
                  icon: UserRound,
                },
                {
                  id: "WALKIN",
                  label: "Walk-Ins",
                  count: patients.filter((p) => p.hasWalkInVisits).length,
                  icon: UserPlus,
                },
                {
                  id: "REPORTS",
                  label: "With Reports",
                  count: patients.filter((p) => p.reportsCount > 0).length,
                  icon: FileText,
                },
                {
                  id: "RX",
                  label: "With Rx",
                  count: patients.filter((p) => p.prescriptionsCount > 0)
                    .length,
                  icon: Pill,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTab(item.id)}
                  className={`group relative flex shrink-0 cursor-pointer flex-col items-center gap-1.5 px-1 pt-1 pb-3 transition-colors focus-visible:outline-none ${
                    isActive
                      ? "text-[#0F172A]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon
                    strokeWidth={isActive ? 2.1 : 1.6}
                    className={`size-6 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                      isActive
                        ? "text-[#00685F]"
                        : "text-[#334155] group-hover:text-[#00685F]"
                    }`}
                  />
                  <span className="flex items-center gap-1 text-xs whitespace-nowrap">
                    <span
                      className={
                        isActive
                          ? "font-extrabold text-[#0F172A]"
                          : "font-medium text-[#475569]"
                      }
                    >
                      {item.label}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-[#00685F]/15 text-[#003732]"
                          : "bg-white/65 text-[#64748B]"
                      }`}
                    >
                      {item.count}
                    </span>
                  </span>
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-full bg-[#00685F]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <UserRound className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Patients Found
          </p>
          <p className="text-sm text-[#475569]">
            Patients appear here automatically once they book an appointment at
            your hospital.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filtered.map((patient) => (
            <article
              key={patient.id}
              className="glass-card flex h-full flex-col justify-between gap-4 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/50"
            >
              <div className="space-y-4">
                <header className="flex items-start justify-between gap-3 border-b border-slate-200/70 pb-3.5">
                  <div className="space-y-1">
                    <h2 className="font-sans text-xl font-extrabold tracking-tight text-[#0F172A]">
                      {patient.name}
                    </h2>
                    <p className="font-mono text-xs text-[#475569]">
                      {patient.email.endsWith("@walkin.mediweb.local")
                        ? "Walk-In Patient"
                        : patient.email}
                    </p>
                    {patient.phone && (
                      <p className="flex items-center gap-1 font-mono text-xs font-semibold text-[#003732]">
                        <Phone className="size-3 text-[#00685F]" />
                        {patient.phone}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {patient.hasAppAccount && patient.hasWalkInVisits ? (
                      <span className="rounded-full border border-[#00685F]/30 bg-[#E6F4F1]/90 px-2.5 py-1 text-[11px] font-bold text-[#003732]">
                        App + Walk-In
                      </span>
                    ) : patient.hasWalkInVisits ? (
                      <span className="rounded-full border border-[#0284C7]/30 bg-[#E7F2FF]/85 px-2.5 py-1 text-[11px] font-bold text-[#00476E]">
                        Walk-In
                      </span>
                    ) : (
                      <span className="rounded-full border border-white/80 bg-white/60 px-2.5 py-1 text-[11px] font-bold text-[#475569]">
                        App
                      </span>
                    )}
                    {patient.bloodGroup && (
                      <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-1 text-xs font-bold text-[#003732]">
                        {patient.bloodGroup}
                      </span>
                    )}
                  </div>
                </header>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <Calendar className="size-3 text-[#00685F]" />
                      Visits
                    </span>
                    <span className="font-sans text-lg font-extrabold tabular-nums text-[#0F172A]">
                      {patient.appointmentsCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <FileText className="size-3 text-[#00685F]" />
                      Reports
                    </span>
                    <span className="font-sans text-lg font-extrabold tabular-nums text-[#0F172A]">
                      {patient.reportsCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <Pill className="size-3 text-[#00685F]" />
                      Rx
                    </span>
                    <span className="font-sans text-lg font-extrabold tabular-nums text-[#0F172A]">
                      {patient.prescriptionsCount}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="flex items-center justify-between border-t border-slate-200/70 pt-3.5">
                <span className="font-mono text-xs tabular-nums text-[#475569]">
                  {patient.lastVisitAt
                    ? `Last visit: ${new Date(patient.lastVisitAt).toLocaleDateString("en-IN")}`
                    : "No visit date yet"}
                </span>
                <Link
                  href={`/receptionist/patients/${patient.id}`}
                  className="glass-btn-primary px-4 py-2 text-xs"
                >
                  <span>View Full History</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
