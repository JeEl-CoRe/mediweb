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
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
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
    if (
      tab === "OUT_OF_STOCK" &&
      (rx.status === "DISPENSED" || !rx.hasOutOfStock)
    ) {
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
    <section className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
        label="Live Pharmacy Status"
      />

      {/* Cardless Floating Search & Icon Status Bar */}
      <div className="space-y-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
          <input
            type="search"
            placeholder="Search diagnosis, doctor, hospital, or medicine..."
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

        {/* Horizontal Icon Status Bar with Bottom Divider Line */}
        <div className="border-b border-slate-300/50">
          <div
            role="tablist"
            aria-label="Prescription pharmacy status"
            className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-9"
          >
            {(
              [
                {
                  id: "ALL",
                  label: "All",
                  count: prescriptions.length,
                  icon: Sparkles,
                },
                {
                  id: "QUEUED",
                  label: "At Pharmacy",
                  count: prescriptions.filter(
                    (r) => r.status !== "DISPENSED" && !r.hasOutOfStock
                  ).length,
                  icon: Clock,
                },
                {
                  id: "OUT_OF_STOCK",
                  label: "Out of Stock",
                  count: prescriptions.filter(
                    (r) => r.status !== "DISPENSED" && r.hasOutOfStock
                  ).length,
                  icon: AlertTriangle,
                },
                {
                  id: "DISPENSED",
                  label: "Dispensed",
                  count: prescriptions.filter((r) => r.status === "DISPENSED")
                    .length,
                  icon: CheckCircle2,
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

      {visible.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Pill className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Prescriptions Found
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Prescriptions issued by your doctors or uploaded by your hospital
            appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map((rx) => {
            const isDispensed = rx.status === "DISPENSED";
            const dispensedAt =
              rx.items.find((i) => i.dispensedAt)?.dispensedAt ?? rx.updatedAt;

            return (
              <article
                key={rx.id}
                className="glass-card flex flex-col gap-4 p-6"
              >
                <header className="flex flex-col justify-between gap-3 border-b border-white/70 pb-4 sm:flex-row sm:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-[#0F172A]">
                        {rx.diagnosis}
                      </h2>
                      {isDispensed ? (
                        rx.hasOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/35 bg-amber-50/85 px-3 py-0.5 text-xs font-bold text-[#92400E]">
                            <AlertTriangle className="size-3" />
                            DISPENSED · {rx.outOfStockCount} NOT RECEIVED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3 py-0.5 text-xs font-bold text-[#003732]">
                            <CheckCircle2 className="size-3" />
                            DISPENSED
                          </span>
                        )
                      ) : rx.hasOutOfStock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-3 py-0.5 text-xs font-bold text-[#881337]">
                          <AlertTriangle className="size-3" />
                          PHARMACY OUT OF STOCK ({rx.outOfStockCount})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/85 bg-[#E7F2FF]/80 px-3 py-0.5 text-xs font-bold text-[#00476E]">
                          <Clock className="size-3" />
                          QUEUED AT PHARMACY
                        </span>
                      )}
                      {rx.appointmentNumber && (
                        <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-0.5 font-mono text-xs tabular-nums text-[#003732]">
                          {rx.appointmentNumber}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                        <Building2 className="size-3.5 text-[#00685F]" />
                        {rx.hospital.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Stethoscope className="size-3.5 text-[#00685F]" />
                        {rx.prescribedBy.name}
                      </span>
                      <span className="font-mono tabular-nums">
                        Issued{" "}
                        {new Date(rx.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    {rx.notes && (
                      <p className="text-sm text-[#0F172A]">
                        <span className="font-bold">Doctor&apos;s Advice:</span>{" "}
                        {rx.notes}
                      </p>
                    )}
                    {isDispensed && (
                      <p className="text-xs font-bold text-[#047857]">
                        Fulfilled by hospital pharmacy on{" "}
                        {new Date(dispensedAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    )}
                    {rx.hasOutOfStock && (
                      <p className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E11D48]/30 bg-[#FFE4E6]/75 px-3 py-1.5 text-xs font-bold text-[#881337]">
                        <AlertTriangle className="size-3.5 shrink-0 text-[#E11D48]" />
                        <span>
                          {isDispensed
                            ? "Not Received (Out of Stock):"
                            : "Currently Out of Stock:"}{" "}
                          {rx.items
                            .filter((i) => i.isOutOfStock)
                            .map((i) => `${i.medicineName} (${i.dosage})`)
                            .join(", ")}
                        </span>
                      </p>
                    )}
                  </div>

                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn-primary shrink-0 px-4 py-2 text-xs"
                    >
                      Prescription Scan
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </header>

                {rx.items.length === 0 ? (
                  <p className="glass-inset px-4 py-3 text-sm text-[#475569]">
                    Scanned prescription attachment — open the link above to
                    view your prescription document.
                  </p>
                ) : (
                  <div className="glass-inset overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-white/75 text-xs font-bold text-[#475569]">
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Medicine &amp; Dosage</th>
                          <th className="px-4 py-3">
                            Frequency &amp; Duration
                          </th>
                          <th className="px-4 py-3">Qty</th>
                          <th className="px-4 py-3 text-right">
                            Pharmacy Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/60">
                        {rx.items.map((item, idx) => (
                          <tr
                            key={item.id}
                            className={
                              item.isOutOfStock
                                ? "bg-[#FFE4E6]/35"
                                : "transition-colors hover:bg-white/30"
                            }
                          >
                            <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#475569]">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`font-bold ${
                                    item.isOutOfStock
                                      ? "text-[#881337]"
                                      : "text-[#0F172A]"
                                  }`}
                                >
                                  {item.medicineName}
                                </span>
                                <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-2 py-0.5 font-mono text-[11px] font-medium text-[#003732]">
                                  {item.dosage}
                                </span>
                              </div>
                              {item.instructions && (
                                <p className="mt-0.5 text-xs text-[#475569]">
                                  {item.instructions}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#0F172A]">
                              {item.frequency} · {item.duration}
                            </td>
                            <td className="px-4 py-3 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                              {item.quantity}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                                  item.isOutOfStock
                                    ? "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]"
                                    : item.isDispensed
                                      ? "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]"
                                      : "border-[#B45309]/35 bg-amber-50/85 text-[#92400E]"
                                }`}
                              >
                                {item.isOutOfStock
                                  ? isDispensed
                                    ? "NOT RECEIVED (OUT OF STOCK)"
                                    : "OUT OF STOCK"
                                  : item.isDispensed
                                    ? "RECEIVED"
                                    : "QUEUED"}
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
