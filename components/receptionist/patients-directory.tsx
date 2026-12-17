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
  UserRound,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { HospitalPatientSummary } from "@/lib/services/receptionist-patients";

interface PatientsDirectoryProps {
  initialPatients: HospitalPatientSummary[];
}

export function PatientsDirectory({
  initialPatients,
}: PatientsDirectoryProps): React.JSX.Element {
  const [patients, setPatients] =
    React.useState<HospitalPatientSummary[]>(initialPatients);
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
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      (p.phone ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">Hospital Patients</h1>
          <p className="text-sm text-[#475569]">
            Hospital patient directory and past visit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex w-full items-center sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
            <input
              type="search"
              placeholder="Search hospital patients by name, email, or phone..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="glass-input h-10 w-full rounded-full pr-4 pl-10 text-sm"
            />
          </div>
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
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
                <header className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-[#0F172A]">
                      {patient.name}
                    </h2>
                    <p className="font-mono text-xs text-[#475569]">
                      {patient.email.endsWith("@walkin.mediweb.local")
                        ? "Walk-In Patient"
                        : patient.email}
                    </p>
                    {patient.phone && (
                      <p className="flex items-center gap-1 font-mono text-xs text-[#475569]">
                        <Phone className="size-3" />
                        {patient.phone}
                      </p>
                    )}
                  </div>
                  {patient.bloodGroup && (
                    <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-1 text-xs font-bold text-[#003732]">
                      {patient.bloodGroup}
                    </span>
                  )}
                </header>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <Calendar className="size-3 text-[#00685F]" />
                      Visits
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#0F172A]">
                      {patient.appointmentsCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <FileText className="size-3 text-[#00685F]" />
                      Reports
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#0F172A]">
                      {patient.reportsCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <Pill className="size-3 text-[#00685F]" />
                      Rx
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#0F172A]">
                      {patient.prescriptionsCount}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="flex items-center justify-between border-t border-white/70 pt-4">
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
