"use client";

import * as React from "react";
import {
  CheckCircle2,
  ExternalLink,
  History,
  Pill,
  Search,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PharmacyPrescriptionRecord } from "@/lib/services/pharmacy-prescriptions";

interface DispenseHistoryProps {
  initialPrescriptions: PharmacyPrescriptionRecord[];
  hospitalName: string;
}

export function DispenseHistory({
  initialPrescriptions,
  hospitalName,
}: DispenseHistoryProps): React.JSX.Element {
  const [prescriptions, setPrescriptions] =
    React.useState<PharmacyPrescriptionRecord[]>(initialPrescriptions);
  const [query, setQuery] = React.useState("");

  const syncHistory = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/pharmacy/prescriptions?view=history", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      prescriptions?: PharmacyPrescriptionRecord[];
    };
    if (data.prescriptions) setPrescriptions(data.prescriptions);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncHistory,
    intervalMs: 8000,
  });

  const visible = prescriptions.filter((rx) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      rx.patient.name,
      rx.patient.email,
      rx.prescribedBy.name,
      rx.diagnosis,
      ...rx.items.map((i) => `${i.medicineName} ${i.dispensedByName ?? ""}`),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <History className="size-4 text-brand" />
            Audited Dispense History — {hospitalName} ({prescriptions.length})
          </h2>
          <p className="text-xs text-copy-muted">
            Completed patient medicine orders fulfilled by your hospital
            pharmacy.
          </p>
        </div>

        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
        />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
        <Input
          placeholder="Search dispensed orders by patient, doctor, or medicine..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-9 rounded-xl border-surface-border bg-surface pl-8 text-xs text-copy-primary placeholder:text-copy-faint"
        />
      </div>

      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <Pill className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Dispensed Orders Found
            </p>
            <p className="text-xs text-copy-muted">
              Completed orders will appear here automatically once dispensed
              from your queue.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((rx) => {
            const dispensedBy =
              rx.items.find((i) => i.dispensedByName)?.dispensedByName ??
              "Hospital Pharmacy";
            const dispensedAt =
              rx.items.find((i) => i.dispensedAt)?.dispensedAt ?? rx.updatedAt;

            return (
              <Card
                key={rx.id}
                className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
              >
                <CardContent className="space-y-3 px-5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-copy-primary">
                          <UserRound className="size-3.5 text-brand" />
                          {rx.patient.name}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-state-success/40 bg-state-success/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-success">
                          <CheckCircle2 className="size-3" />
                          ORDER DISPENSED
                        </span>
                      </div>
                      <p className="text-copy-secondary">{rx.diagnosis}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-copy-muted">
                        <span className="inline-flex items-center gap-1">
                          <Stethoscope className="size-3.5 text-brand" />
                          {rx.prescribedBy.name}
                        </span>
                        <span>
                          Dispensed by{" "}
                          <strong className="text-copy-secondary">
                            {dispensedBy}
                          </strong>{" "}
                          on{" "}
                          {new Date(dispensedAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>
                    </div>

                    {rx.fileUrl && (
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand hover:bg-brand/20"
                      >
                        Scan
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {rx.items.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-surface-border bg-elevated/50">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-surface-border bg-elevated text-[11px] font-medium text-copy-muted">
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Medicine &amp; Dosage</th>
                            <th className="px-3 py-2">Schedule</th>
                            <th className="px-3 py-2">Qty</th>
                            <th className="px-3 py-2 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-border">
                          {rx.items.map((item, idx) => (
                            <tr
                              key={item.id}
                              className={
                                item.isOutOfStock ? "bg-state-error/5" : ""
                              }
                            >
                              <td className="px-3 py-2 font-mono text-copy-muted">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2 font-semibold text-copy-primary">
                                {item.medicineName}{" "}
                                <span className="font-mono text-brand">
                                  {item.dosage}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-copy-secondary">
                                {item.frequency} · {item.duration}
                              </td>
                              <td className="px-3 py-2 font-mono text-copy-primary">
                                {item.quantity}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <span
                                  className={`inline-block rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                    item.isDispensed
                                      ? "border-state-success/30 bg-state-success/10 text-state-success"
                                      : "border-state-error/40 bg-state-error/10 text-state-error"
                                  }`}
                                >
                                  {item.isDispensed
                                    ? "DISPENSED"
                                    : "NOT RECEIVED (OUT OF STOCK)"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
