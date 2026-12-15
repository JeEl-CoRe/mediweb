"use client";

import * as React from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pill,
  Search,
  Stethoscope,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PatientPrescriptionItem } from "@/lib/services/patient-records";

interface PrescriptionsListProps {
  initialPrescriptions: PatientPrescriptionItem[];
}

type RxTab = "ALL" | "QUEUED" | "OUT_OF_STOCK" | "DISPENSED";

export function PrescriptionsList({
  initialPrescriptions,
}: PrescriptionsListProps): React.JSX.Element {
  const [prescriptions, setPrescriptions] =
    React.useState<PatientPrescriptionItem[]>(initialPrescriptions);
  const [tab, setTab] = React.useState<RxTab>("ALL");
  const [query, setQuery] = React.useState("");

  const syncPrescriptions = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/patient/prescriptions", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      prescriptions?: PatientPrescriptionItem[];
    };
    if (data.prescriptions) setPrescriptions(data.prescriptions);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncPrescriptions,
    intervalMs: 5000,
  });

  const visible = prescriptions.filter((rx) => {
    if (tab === "DISPENSED" && rx.status !== "DISPENSED") return false;
    if (tab === "OUT_OF_STOCK" && (rx.status === "DISPENSED" || !rx.hasOutOfStock)) {
      return false;
    }
    if (tab === "QUEUED" && (rx.status === "DISPENSED" || rx.hasOutOfStock)) {
      return false;
    }

    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      rx.diagnosis,
      rx.notes ?? "",
      rx.hospital.name,
      rx.prescribedBy.name,
      rx.appointmentNumber ?? "",
      ...rx.items.map((i) => i.medicineName),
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
            <Pill className="size-4 text-brand" />
            My Prescriptions &amp; Pharmacy Status ({prescriptions.length})
          </h2>
          <p className="text-xs text-copy-muted">
            View doctor-prescribed medicines, dosage instructions, uploaded
            scans, and live hospital pharmacy dispensing status.
          </p>
        </div>

        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
          label="Live Pharmacy Status"
        />
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: `All (${prescriptions.length})` },
              {
                id: "QUEUED",
                label: `At Pharmacy (${prescriptions.filter((r) => r.status !== "DISPENSED" && !r.hasOutOfStock).length})`,
              },
              {
                id: "OUT_OF_STOCK",
                label: `Out of Stock (${prescriptions.filter((r) => r.status !== "DISPENSED" && r.hasOutOfStock).length})`,
              },
              {
                id: "DISPENSED",
                label: `Dispensed (${prescriptions.filter((r) => r.status === "DISPENSED").length})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
          <Input
            placeholder="Search diagnosis, doctor, or medicine..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-9 rounded-xl border-surface-border bg-surface pl-8 text-xs text-copy-primary placeholder:text-copy-faint"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <Pill className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Prescriptions Found
            </p>
            <p className="text-xs text-copy-muted">
              Prescriptions issued by your doctors or uploaded by your hospital
              appear here automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((rx) => {
            const isDispensed = rx.status === "DISPENSED";
            const dispensedAt =
              rx.items.find((i) => i.dispensedAt)?.dispensedAt ?? rx.updatedAt;

            return (
              <Card
                key={rx.id}
                className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
              >
                <CardContent className="space-y-4 px-5 text-xs">
                  <div className="flex flex-col justify-between gap-3 border-b border-surface-border pb-3.5 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-copy-primary">
                          {rx.diagnosis}
                        </span>
                        {isDispensed ? (
                          rx.hasOutOfStock ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-state-warning/40 bg-state-warning/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-warning">
                              <AlertTriangle className="size-3" />
                              DISPENSED · {rx.outOfStockCount} NOT RECEIVED
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-state-success/40 bg-state-success/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-success">
                              <CheckCircle2 className="size-3" />
                              DISPENSED
                            </span>
                          )
                        ) : rx.hasOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-state-error/40 bg-state-error/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-error">
                            <AlertTriangle className="size-3" />
                            PHARMACY OUT OF STOCK ({rx.outOfStockCount})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-state-warning/40 bg-state-warning/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-warning">
                            <Clock className="size-3" />
                            QUEUED AT PHARMACY
                          </span>
                        )}
                        {rx.appointmentNumber && (
                          <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                            {rx.appointmentNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-copy-muted">
                        <span className="inline-flex items-center gap-1 text-copy-secondary">
                          <Building2 className="size-3.5 text-brand" />
                          {rx.hospital.name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Stethoscope className="size-3.5 text-brand" />
                          {rx.prescribedBy.name}
                        </span>
                        <span>
                          Issued{" "}
                          {new Date(rx.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>

                      {rx.notes && (
                        <p className="text-copy-secondary">
                          Doctor&apos;s Advice: {rx.notes}
                        </p>
                      )}
                      {isDispensed && (
                        <p className="text-state-success">
                          Fulfilled by hospital pharmacy on{" "}
                          {new Date(dispensedAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </p>
                      )}
                    </div>

                    {rx.fileUrl && (
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand hover:bg-brand/20"
                      >
                        Prescription Scan
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {rx.items.length === 0 ? (
                    <p className="rounded-xl border border-surface-border bg-elevated px-4 py-3 text-copy-muted">
                      Scanned prescription attachment — open the link above to
                      view your prescription document.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-surface-border bg-elevated/50">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-surface-border bg-elevated text-[11px] font-medium text-copy-muted">
                            <th className="px-3.5 py-2.5">#</th>
                            <th className="px-3.5 py-2.5">Medicine &amp; Dosage</th>
                            <th className="px-3.5 py-2.5">
                              Frequency &amp; Duration
                            </th>
                            <th className="px-3.5 py-2.5">Qty</th>
                            <th className="px-3.5 py-2.5 text-right">
                              Pharmacy Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-border">
                          {rx.items.map((item, idx) => (
                            <tr key={item.id}>
                              <td className="px-3.5 py-2.5 font-mono text-copy-muted">
                                {idx + 1}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="font-semibold text-copy-primary">
                                  {item.medicineName}
                                </span>{" "}
                                <span className="rounded-md border border-brand/30 bg-accent-dim px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand">
                                  {item.dosage}
                                </span>
                                {item.instructions && (
                                  <p className="mt-0.5 text-[11px] text-copy-muted">
                                    {item.instructions}
                                  </p>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-copy-secondary">
                                {item.frequency} · {item.duration}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono font-semibold text-copy-primary">
                                {item.quantity}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <span
                                  className={`inline-block rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                    item.isDispensed
                                      ? "border-state-success/30 bg-state-success/10 text-state-success"
                                      : item.isOutOfStock
                                        ? "border-state-error/40 bg-state-error/10 text-state-error"
                                        : "border-state-warning/30 bg-state-warning/10 text-state-warning"
                                  }`}
                                >
                                  {item.isDispensed
                                    ? "RECEIVED"
                                    : item.isOutOfStock
                                      ? isDispensed
                                        ? "NOT RECEIVED (OUT OF STOCK)"
                                        : "OUT OF STOCK"
                                      : "QUEUED"}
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
