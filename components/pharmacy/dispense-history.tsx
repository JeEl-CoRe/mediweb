"use client";

import * as React from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Pill,
  Search,
  Sparkles,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PharmacyPrescriptionRecord } from "@/lib/services/pharmacy-prescriptions";

interface DispenseHistoryProps {
  initialPrescriptions: PharmacyPrescriptionRecord[];
  hospitalName: string;
}

type HistoryTab = "ALL" | "FULL" | "PARTIAL";

export function DispenseHistory({
  initialPrescriptions,
  hospitalName,
}: DispenseHistoryProps): React.JSX.Element {
  void hospitalName;
  const [prescriptions, setPrescriptions] =
    React.useState<PharmacyPrescriptionRecord[]>(initialPrescriptions);
  const [tab, setTab] = React.useState<HistoryTab>("ALL");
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
    if (tab === "FULL" && rx.hasOutOfStock) return false;
    if (tab === "PARTIAL" && !rx.hasOutOfStock) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      rx.patient.name,
      rx.patient.email,
      rx.patient.phone ?? "",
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
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Cardless Floating Search Bar & Horizontal Outline-Icon Tabs */}
      <div className="space-y-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
          <input
            type="search"
            placeholder="Search dispensed orders by patient, doctor, or medicine..."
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
            aria-label="Dispense history filter"
            className="no-scrollbar flex items-center gap-7 overflow-x-auto pt-1 sm:gap-10"
          >
            {(
              [
                {
                  id: "ALL",
                  label: "All Dispensed",
                  count: prescriptions.length,
                  icon: Sparkles,
                },
                {
                  id: "FULL",
                  label: "Full Orders",
                  count: prescriptions.filter((r) => !r.hasOutOfStock).length,
                  icon: CheckCircle2,
                },
                {
                  id: "PARTIAL",
                  label: "With Out of Stock",
                  count: prescriptions.filter((r) => r.hasOutOfStock).length,
                  icon: AlertTriangle,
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
          <p className="font-sans text-base font-extrabold text-[#0F172A]">
            No Dispensed Orders Found
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Completed orders appear here automatically once dispensed from your
            queue.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visible.map((rx) => {
            const dispensedBy =
              rx.items.find((i) => i.dispensedByName)?.dispensedByName ??
              "Hospital Pharmacy";
            const dispensedAt =
              rx.items.find((i) => i.dispensedAt)?.dispensedAt ?? rx.updatedAt;

            return (
              <article
                key={rx.id}
                className="glass-card space-y-3 p-4 sm:p-5"
              >
                <header className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-200/70 pb-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#00685F]/25 bg-[#E6F4F1]/80 text-[#00685F]">
                        <UserRound className="size-4" />
                      </div>
                      <h2 className="font-sans text-lg font-extrabold tracking-tight text-[#0F172A]">
                        {rx.patient.name}
                      </h2>
                      {rx.hasOutOfStock ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#881337]">
                          <AlertTriangle className="size-3" />
                          DISPENSED · {rx.outOfStockCount} DID NOT DISPENSE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#003732]">
                          <CheckCircle2 className="size-3" />
                          ORDER DISPENSED
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                        <Stethoscope className="size-3 text-[#00685F]" />
                        {rx.prescribedBy.name}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="size-3 text-[#00685F]" />
                        {new Date(dispensedAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                      <span>
                        Dispensed by{" "}
                        <strong className="text-[#0F172A]">
                          {dispensedBy}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                      Scan
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </header>

                <div className="rounded-xl border border-white/80 bg-white/50 px-3.5 py-2 text-sm text-[#0F172A]">
                  <span className="font-bold text-[#475569]">Diagnosis:</span>{" "}
                  <span className="font-bold text-[#0F172A]">
                    {rx.diagnosis}
                  </span>
                </div>

                {rx.items.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-white/80 bg-white/45">
                    <table className="w-full border-collapse text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200/70 bg-white/45 text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                          <th className="w-10 px-3 py-2">#</th>
                          <th className="px-3 py-2">Medicine &amp; Dosage</th>
                          <th className="px-3 py-2">Schedule</th>
                          <th className="w-16 px-3 py-2">Qty</th>
                          <th className="px-3 py-2 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60">
                        {rx.items.map((item, idx) => (
                          <tr
                            key={item.id}
                            className={
                              item.isOutOfStock ? "bg-[#FFE4E6]/35" : ""
                            }
                          >
                            <td className="px-3 py-2 font-mono text-xs tabular-nums text-[#475569]">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2 font-bold text-[#0F172A]">
                              {item.medicineName}{" "}
                              <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003732]">
                                {item.dosage}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-xs text-[#475569] sm:text-sm">
                              {item.frequency} · {item.duration}
                            </td>
                            <td className="px-3 py-2 font-mono text-xs font-bold tabular-nums text-[#0F172A] sm:text-sm">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold sm:text-[11px] ${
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
