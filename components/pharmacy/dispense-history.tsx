"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Pill,
  Search,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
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
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">
            Dispense History ({prescriptions.length})
          </h1>
          <p className="text-sm text-[#475569]">
            Completed patient medicine orders fulfilled by {hospitalName}{" "}
            pharmacy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex w-full items-center sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
            <input
              type="search"
              placeholder="Search dispensed orders by patient, doctor, or medicine..."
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

      {visible.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Pill className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Dispensed Orders Found
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Completed orders will appear here automatically once dispensed from
            your queue.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((rx) => {
            const dispensedBy =
              rx.items.find((i) => i.dispensedByName)?.dispensedByName ??
              "Hospital Pharmacy";
            const dispensedAt =
              rx.items.find((i) => i.dispensedAt)?.dispensedAt ?? rx.updatedAt;

            return (
              <article key={rx.id} className="glass-card space-y-4 p-6">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-[#0F172A]">
                        <UserRound className="size-4 text-[#00685F]" />
                        {rx.patient.name}
                      </h2>
                      {rx.hasOutOfStock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-3 py-0.5 text-xs font-bold text-[#881337]">
                          <AlertTriangle className="size-3" />
                          DISPENSED · {rx.outOfStockCount} DID NOT DISPENSE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3 py-0.5 text-xs font-bold text-[#003732]">
                          <CheckCircle2 className="size-3" />
                          ORDER DISPENSED
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {rx.diagnosis}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="size-3.5 text-[#00685F]" />
                        {rx.prescribedBy.name}
                      </span>
                      <span>
                        Dispensed by{" "}
                        <strong className="text-[#0F172A]">
                          {dispensedBy}
                        </strong>{" "}
                        on{" "}
                        <span className="font-mono tabular-nums">
                          {new Date(dispensedAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </span>
                    </div>
                  </div>

                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn-secondary shrink-0 px-4 py-1.5 text-xs"
                    >
                      Scan
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </header>

                {rx.items.length > 0 && (
                  <div className="glass-inset overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/75 text-xs font-bold text-[#475569]">
                          <th className="px-4 py-2.5">#</th>
                          <th className="px-4 py-2.5">Medicine &amp; Dosage</th>
                          <th className="px-4 py-2.5">Schedule</th>
                          <th className="px-4 py-2.5">Qty</th>
                          <th className="px-4 py-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/60">
                        {rx.items.map((item, idx) => (
                          <tr
                            key={item.id}
                            className={
                              item.isOutOfStock ? "bg-[#FFE4E6]/35" : ""
                            }
                          >
                            <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#475569]">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-2.5 font-bold text-[#0F172A]">
                              {item.medicineName}{" "}
                              <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 font-mono text-[11px] font-medium text-[#003732]">
                                {item.dosage}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-sm text-[#475569]">
                              {item.frequency} · {item.duration}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-sm font-bold tabular-nums text-[#0F172A]">
                              {item.quantity}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                                  item.isOutOfStock || !item.isDispensed
                                    ? "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]"
                                    : "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]"
                                }`}
                              >
                                {item.isOutOfStock || !item.isDispensed
                                  ? "DID NOT DISPENSE (OUT OF STOCK)"
                                  : "DISPENSED"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
