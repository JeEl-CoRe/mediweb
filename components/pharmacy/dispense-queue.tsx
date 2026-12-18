"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  PackageCheck,
  Phone,
  Pill,
  Search,
  Sparkles,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  PharmacyPrescriptionRecord,
  PharmacySummary,
} from "@/lib/services/pharmacy-prescriptions";

interface DispenseQueueProps {
  initialPrescriptions: PharmacyPrescriptionRecord[];
  initialSummary: PharmacySummary;
  hospitalName: string;
  pharmacistName?: string;
}

type QueueTab = "ALL" | "READY" | "OUT_OF_STOCK";

export function DispenseQueue({
  initialPrescriptions,
  initialSummary,
  hospitalName,
  pharmacistName,
}: DispenseQueueProps): React.JSX.Element {
  void hospitalName;
  void pharmacistName;
  const router = useRouter();
  const [prescriptions, setPrescriptions] =
    React.useState<PharmacyPrescriptionRecord[]>(initialPrescriptions);
  const [summary, setSummary] = React.useState<PharmacySummary>(initialSummary);
  const [tab, setTab] = React.useState<QueueTab>("ALL");
  const [query, setQuery] = React.useState("");
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const syncQueue = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/pharmacy/prescriptions?view=queue", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      prescriptions?: PharmacyPrescriptionRecord[];
      summary?: PharmacySummary;
    };
    if (data.prescriptions) setPrescriptions(data.prescriptions);
    if (data.summary) setSummary(data.summary);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncQueue,
    intervalMs: 5000,
  });

  const visible = prescriptions.filter((rx) => {
    if (tab === "READY" && rx.hasOutOfStock) return false;
    if (tab === "OUT_OF_STOCK" && !rx.hasOutOfStock) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      rx.patient.name,
      rx.patient.email,
      rx.patient.phone ?? "",
      rx.prescribedBy.name,
      rx.diagnosis,
      rx.appointmentNumber ?? "",
      ...rx.items.map((i) => i.medicineName),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  async function handleToggleOutOfStock(
    prescriptionId: string,
    itemId: string,
    nextOutOfStock: boolean
  ): Promise<void> {
    setError(null);
    setFeedback(null);
    setBusyKey(`stock:${itemId}`);

    try {
      const res = await fetch(
        `/api/pharmacy/prescriptions/${prescriptionId}/items/${itemId}/out-of-stock`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isOutOfStock: nextOutOfStock }),
        }
      );
      const data = (await res.json()) as {
        medicineName?: string;
        isOutOfStock?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to update out-of-stock status.");
        return;
      }

      setFeedback(
        data.isOutOfStock
          ? `${data.medicineName ?? "Medicine"} ticked Out of Stock — it will show as "Not Received" to the patient when you dispense this order.`
          : `${data.medicineName ?? "Medicine"} marked back in stock.`
      );
      await syncQueue();
      router.refresh();
    } catch {
      setError("Network error while updating medicine stock status.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDispenseOrder(prescriptionId: string): Promise<void> {
    setError(null);
    setFeedback(null);
    setBusyKey(`dispense:${prescriptionId}`);

    try {
      const res = await fetch(
        `/api/pharmacy/prescriptions/${prescriptionId}/dispense`,
        { method: "PATCH" }
      );
      const data = (await res.json()) as {
        dispensedItemsCount?: number;
        notReceivedItemsCount?: number;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to dispense this order.");
        return;
      }

      const notReceivedNote =
        (data.notReceivedItemsCount ?? 0) > 0
          ? ` (${data.notReceivedItemsCount} out-of-stock medicine(s) marked Not Received for the patient)`
          : "";
      setFeedback(
        `Order dispensed: ${data.dispensedItemsCount ?? 0} medicine(s) given${notReceivedNote} — moved to Dispense History and synced live to Patient.`
      );
      await syncQueue();
      router.refresh();
    } catch {
      setError("Network error while dispensing order.");
    } finally {
      setBusyKey(null);
    }
  }

  const metrics = [
    {
      label: "Ready To Dispense",
      value: summary.pendingOrders,
      hint: "All medicines in stock",
      icon: Clock,
      href: "/pharmacy",
      accent: "text-[#0F172A]",
    },
    {
      label: "With Out of Stock",
      value: summary.outOfStockOrders,
      hint: `${summary.outOfStockItems} out-of-stock item(s) total`,
      icon: AlertTriangle,
      href: "/pharmacy/history",
      accent: "text-[#B45309]",
    },
    {
      label: "Medicines In Queue",
      value: summary.pendingItems,
      hint: "Across active orders",
      icon: Pill,
      href: "/pharmacy",
      accent: "text-[#00685F]",
    },
    {
      label: "Dispensed Orders",
      value: summary.completedOrders,
      hint: "View dispense history",
      icon: CheckCircle2,
      href: "/pharmacy/history",
      accent: "text-[#0F172A]",
    },
  ];

  return (
    <div className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Top KPI Summary Strip with Clean Bottom Divider Line */}
      <section className="border-b border-slate-300/50 pb-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {metrics.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.label}
                href={m.href}
                className="glass-panel flex flex-col justify-between gap-2.5 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/60 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                  <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                    {m.label}
                  </span>
                  <Icon className="size-4 shrink-0 text-[#00685F]" />
                </div>
                <div>
                  <p
                    className={`font-sans text-3xl leading-none font-extrabold tracking-tight tabular-nums ${m.accent}`}
                  >
                    {m.value}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#475569]">
                    {m.hint}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Medicine Queue Section */}
      <section className="space-y-5">
        {/* Cardless Floating Search Pill + Horizontal Outline-Icon Tabs */}
        <div className="space-y-4">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
            <input
              type="search"
              placeholder="Search patient, phone, doctor, token, or medicine..."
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

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-4 py-3 text-xs font-bold text-[#881337]"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
              <span>{error}</span>
            </div>
          )}

          {feedback && (
            <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/85 px-4 py-3 text-xs font-bold text-[#003732]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Horizontal Outline-Icon Filter Tabs with Bottom Divider Line */}
          <div className="border-b border-slate-300/50">
            <div
              role="tablist"
              aria-label="Medicine queue status"
              className="no-scrollbar flex items-center gap-7 overflow-x-auto pt-1 sm:gap-10"
            >
              {(
                [
                  {
                    id: "ALL",
                    label: "All Orders",
                    count: prescriptions.length,
                    icon: Sparkles,
                  },
                  {
                    id: "READY",
                    label: "Ready",
                    count: prescriptions.filter((p) => !p.hasOutOfStock).length,
                    icon: CheckCircle2,
                  },
                  {
                    id: "OUT_OF_STOCK",
                    label: "Out of Stock",
                    count: prescriptions.filter((p) => p.hasOutOfStock).length,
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

        {/* Compact Unified Patient Order Templates */}
        {visible.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-[#00685F]/25 bg-[#E6F4F1]/80 text-[#00685F]">
              <PackageCheck className="size-6" />
            </div>
            <p className="font-sans text-base font-extrabold text-[#0F172A]">
              Dispensing Queue Clear
            </p>
            <p className="max-w-md text-sm text-[#475569]">
              No patient medicine orders match this view. New doctor
              prescriptions appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {visible.map((rx) => {
              const isOrderBusy = busyKey === `dispense:${rx.id}`;
              const inStockCount = rx.items.length - rx.outOfStockCount;
              const canDispense = busyKey === null;

              return (
                <article
                  key={rx.id}
                  className={`glass-card flex flex-col gap-3.5 p-4 sm:p-5 ${
                    rx.hasOutOfStock ? "ring-1 ring-[#E11D48]/25" : ""
                  }`}
                >
                  {/* Compact Patient & Order Header */}
                  <header className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-200/70 pb-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#00685F]/25 bg-[#E6F4F1]/80 text-[#00685F]">
                          <UserRound className="size-4" />
                        </div>
                        <h3 className="font-sans text-lg font-extrabold tracking-tight text-[#0F172A]">
                          {rx.patient.name}
                        </h3>
                        {rx.hasOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#881337]">
                            <AlertTriangle className="size-3" />
                            PARTIAL STOCK ({rx.outOfStockCount} OUT)
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#003732]">
                            READY TO DISPENSE
                          </span>
                        )}
                        {rx.appointmentNumber && (
                          <span className="rounded-full border border-white/85 bg-[#E7F2FF]/80 px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#00476E]">
                            {rx.appointmentNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#0F172A]">
                          <Calendar className="size-3 text-[#00685F]" />
                          {new Date(rx.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                        {rx.patient.phone && (
                          <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#003732]">
                            <Phone className="size-3 text-[#00685F]" />
                            {rx.patient.phone}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                          <Stethoscope className="size-3 text-[#00685F]" />
                          {rx.prescribedBy.name}
                        </span>
                        <span className="font-mono text-[11px]">
                          {rx.patient.email.endsWith("@walkin.mediweb.local")
                            ? "Walk-In Patient"
                            : rx.patient.email}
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
                        Prescription Scan
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </header>

                  {/* Compact Diagnosis Strip */}
                  <div className="rounded-xl border border-white/80 bg-white/50 px-3.5 py-2 text-sm text-[#0F172A]">
                    <span className="font-bold text-[#475569]">Diagnosis:</span>{" "}
                    <span className="font-bold text-[#0F172A]">
                      {rx.diagnosis}
                    </span>
                    {rx.notes ? (
                      <span className="text-xs text-[#475569]">
                        {" "}
                        · <strong className="text-[#334155]">Note:</strong>{" "}
                        {rx.notes}
                      </span>
                    ) : null}
                  </div>

                  {/* Compact Unified Patient Medicine List Template */}
                  {rx.items.length === 0 ? (
                    <div className="rounded-xl border border-white/80 bg-white/45 px-3.5 py-2.5 text-xs text-[#475569] sm:text-sm">
                      Scanned prescription order (no digital medicine rows).
                      Review the attached scan above and click{" "}
                      <strong className="text-[#0F172A]">
                        Dispense This Order
                      </strong>{" "}
                      when ready.
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-white/80 bg-white/45">
                      <table className="w-full border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-slate-200/70 bg-white/45 text-[10px] font-bold uppercase tracking-wider text-[#475569]">
                            <th className="w-10 px-3 py-2">#</th>
                            <th className="px-3 py-2">Medicine &amp; Dosage</th>
                            <th className="px-3 py-2">
                              Frequency &amp; Duration
                            </th>
                            <th className="w-16 px-3 py-2">Qty</th>
                            <th className="w-36 px-3 py-2 text-right">
                              Stock Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60">
                          {rx.items.map((item, idx) => {
                            const isStockBusy = busyKey === `stock:${item.id}`;
                            return (
                              <tr
                                key={item.id}
                                className={
                                  item.isOutOfStock
                                    ? "bg-[#FFE4E6]/35"
                                    : "transition-colors hover:bg-white/35"
                                }
                              >
                                <td className="px-3 py-2.5 font-mono text-xs tabular-nums text-[#475569]">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-2.5">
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
                                    <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#003732]">
                                      {item.dosage}
                                    </span>
                                  </div>
                                  {item.instructions && (
                                    <p className="mt-0.5 text-[11px] text-[#475569]">
                                      {item.instructions}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-xs text-[#0F172A] sm:text-sm">
                                  {item.frequency} · {item.duration}
                                </td>
                                <td className="px-3 py-2.5 font-mono text-xs font-bold tabular-nums text-[#0F172A] sm:text-sm">
                                  {item.quantity}
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                  <label className="inline-flex cursor-pointer items-center justify-end gap-2 select-none">
                                    {isStockBusy ? (
                                      <Loader2 className="size-4 animate-spin text-[#00685F]" />
                                    ) : (
                                      <input
                                        type="checkbox"
                                        checked={item.isOutOfStock}
                                        disabled={busyKey !== null}
                                        onChange={(e) =>
                                          handleToggleOutOfStock(
                                            rx.id,
                                            item.id,
                                            e.target.checked
                                          )
                                        }
                                        className="size-4 cursor-pointer rounded border-slate-400 accent-[#E11D48]"
                                      />
                                    )}
                                    <span
                                      className={`text-xs font-bold ${
                                        item.isOutOfStock
                                          ? "text-[#881337]"
                                          : "text-[#003732]"
                                      }`}
                                    >
                                      {item.isOutOfStock
                                        ? "Out of Stock"
                                        : "In Stock"}
                                    </span>
                                  </label>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Single Order Dispense Footer with Divider Line */}
                  <footer className="flex flex-col items-stretch justify-between gap-2.5 border-t border-slate-200/70 pt-3 sm:flex-row sm:items-center">
                    {rx.hasOutOfStock ? (
                      <p className="flex items-center gap-2 text-xs font-medium text-[#92400E] sm:text-sm">
                        <AlertTriangle className="size-4 shrink-0 text-[#B45309]" />
                        <span>
                          {inStockCount} in-stock item(s) dispensed;{" "}
                          <strong className="text-[#881337]">
                            {rx.outOfStockCount} out-of-stock
                          </strong>{" "}
                          marked <strong>Not Received</strong>.
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-2 text-xs font-medium text-[#003732] sm:text-sm">
                        <CheckCircle2 className="size-4 shrink-0 text-[#00685F]" />
                        <span>
                          All {rx.items.length} medicine(s) in stock and ready
                          to dispense.
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={!canDispense}
                      onClick={() => handleDispenseOrder(rx.id)}
                      className="glass-btn-solid h-10 shrink-0 px-5 text-xs sm:text-sm"
                    >
                      {isOrderBusy ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          Dispensing...
                        </>
                      ) : (
                        <>
                          <PackageCheck className="size-4" />
                          Dispense This Order
                        </>
                      )}
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
