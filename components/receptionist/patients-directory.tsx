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
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
          <Input
            placeholder="Search hospital patients by name, email, or phone..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 rounded-xl border-surface-border bg-surface pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
          />
        </div>
        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <UserRound className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Patients Found
            </p>
            <p className="text-xs text-copy-muted">
              Patients appear here automatically once they book an appointment
              at your hospital.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((patient) => (
            <Card
              key={patient.id}
              className="rounded-2xl border border-surface-border bg-surface py-5 ring-0 transition-colors hover:border-brand/40"
            >
              <CardContent className="space-y-3.5 px-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-copy-primary">
                      {patient.name}
                    </h3>
                    <p className="font-mono text-xs text-copy-muted">
                      {patient.email}
                    </p>
                    {patient.phone && (
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-copy-muted">
                        <Phone className="size-3" />
                        {patient.phone}
                      </p>
                    )}
                  </div>
                  {patient.bloodGroup && (
                    <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-xs font-semibold text-brand">
                      {patient.bloodGroup}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                    <p className="flex items-center gap-1 text-[10px] text-copy-muted">
                      <Calendar className="size-3 text-brand" />
                      Visits
                    </p>
                    <p className="mt-0.5 font-mono font-semibold text-copy-primary">
                      {patient.appointmentsCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                    <p className="flex items-center gap-1 text-[10px] text-copy-muted">
                      <FileText className="size-3 text-brand" />
                      Reports
                    </p>
                    <p className="mt-0.5 font-mono font-semibold text-copy-primary">
                      {patient.reportsCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                    <p className="flex items-center gap-1 text-[10px] text-copy-muted">
                      <Pill className="size-3 text-brand" />
                      Rx
                    </p>
                    <p className="mt-0.5 font-mono font-semibold text-copy-primary">
                      {patient.prescriptionsCount}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-surface-border pt-3">
                  <span className="text-[11px] text-copy-muted">
                    {patient.lastVisitAt
                      ? `Last visit: ${new Date(patient.lastVisitAt).toLocaleDateString("en-IN")}`
                      : "No visit date yet"}
                  </span>
                  <Link
                    href={`/receptionist/patients/${patient.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                  >
                    View Full History
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
