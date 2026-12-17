"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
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
import type { DoctorPatientSummary } from "@/lib/services/doctor-patients";

interface DoctorPatientsDirectoryProps {
  initialPatients: DoctorPatientSummary[];
}

export function DoctorPatientsDirectory({
  initialPatients,
}: DoctorPatientsDirectoryProps): React.JSX.Element {
  const [patients, setPatients] =
    React.useState<DoctorPatientSummary[]>(initialPatients);
  const [query, setQuery] = React.useState("");

  const syncPatients = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/doctor/patients", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { patients?: DoctorPatientSummary[] };
    if (data.patients) setPatients(data.patients);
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
      (p.phone ?? "").toLowerCase().includes(q) ||
      (p.bloodGroup ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">My Patients</h1>
          <p className="text-sm text-[#475569]">
            Full clinical history, medical reports, and past visits for patients
            under your care.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex w-full items-center sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
            <input
              type="search"
              placeholder="Search patients by name, email, or phone..."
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
            No Assigned Patients Found
          </p>
          <p className="text-sm text-[#475569]">
            Patients assigned to your consultations appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {filtered.map((patient) => {
            const hasAllergy =
              Boolean(patient.allergies) &&
              patient.allergies!.toLowerCase() !== "none reported" &&
              patient.allergies!.toLowerCase() !== "none";

            return (
              <article
                key={patient.id}
                className="glass-card flex flex-col justify-between gap-4 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/50"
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

                  {hasAllergy && (
                    <p className="inline-flex items-center gap-1.5 rounded-full border border-[#B45309]/35 bg-amber-50/85 px-3 py-1 text-xs font-bold text-[#92400E]">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      Allergies: {patient.allergies}
                    </p>
                  )}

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

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/70 pt-4">
                  <Link
                    href={`/doctor/prescriptions?patientId=${patient.id}`}
                    className="glass-btn-secondary px-4 py-2 text-xs"
                  >
                    <Pill className="size-3.5 text-[#00685F]" />
                    Write Prescription
                  </Link>
                  <Link
                    href={`/doctor/patients/${patient.id}`}
                    className="glass-btn-primary px-4 py-2 text-xs"
                  >
                    <span>Clinical Timeline</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
