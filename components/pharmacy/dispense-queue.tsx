"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  PackageCheck,
  Phone,
  Pill,
  Search,
  Stethoscope,
  UserRound,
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
  pharmacistName = "Pharmacy Desk",
}: DispenseQueueProps): React.JSX.Element {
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
    },
    {
      label: "With Out of Stock",
      value: summary.outOfStockOrders,
      hint: `${summary.outOfStockItems} out-of-stock medicine(s) total`,
      icon: AlertTriangle,
      href: "/pharmacy/history",
    },
    {
      label: "Medicines In Queue",
      value: summary.pendingItems,
      hint: "Across active patient orders",
      icon: Pill,
      href: "/pharmacy",
    },
    {
      label: "Dispensed Orders",
      value: summary.completedOrders,
      hint: "View in dispense history",
      icon: CheckCircle2,
      href: "/pharmacy/history",
    },
  ];

  return (
    <div className="space-y-9">
      {/* Stitch Editorial Welcome + KPI Strip */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="editorial-display text-balance">
            Pharmacy desk,{" "}
            <span className="italic text-[#00685F]">{pharmacistName}.</span>
          </h1>
          <p className="max-w-prose text-base text-[#475569]">
            Review incoming prescriptions from {hospitalName} doctors, mark any
            out-of-stock items, and dispense fulfilled patient medicine orders.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {metrics.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.label}
                href={m.href}
                className="glass-panel flex flex-col justify-between gap-3 p-5 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#475569]">
                    {m.label}
                  </span>
                  <Icon className="size-4 text-[#00685F]" />
                </div>
                <div>
                  <p className="font-heading text-[34px] leading-none font-semibold tabular-nums text-[#0F172A]">
                    {m.value}
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">{m.hint}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Medicine Queue Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="editorial-heading">Patient Medicine Orders</h2>
            <p className="max-w-prose text-sm text-[#475569]">
              Review all medicines for each patient in one template. Tick any
              medicine that is Out of Stock (it will show as{" "}
              <strong className="text-[#0F172A]">Not Received</strong> to the
              patient), then click{" "}
              <strong className="text-[#0F172A]">Dispense This Order</strong>.
            </p>
          </div>

          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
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

        {/* Filter Pills + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: `All Orders (${prescriptions.length})` },
                {
                  id: "READY",
                  label: `Ready (${prescriptions.filter((p) => !p.hasOutOfStock).length})`,
                },
                {
                  id: "OUT_OF_STOCK",
                  label: `Out of Stock (${prescriptions.filter((p) => p.hasOutOfStock).length})`,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 text-xs ${
                  tab === item.id ? "glass-pill-active" : "glass-pill-idle"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative flex w-full items-center sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
            <input
              type="search"
              placeholder="Search patient, doctor, or medicine..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="glass-input h-10 w-full rounded-full pr-4 pl-10 text-sm"
            />
          </div>
        </div>

        {/* Unified Patient Order Templates */}
        {visible.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-[#00685F]/25 bg-[#E6F4F1]/80 text-[#00685F]">
              <PackageCheck className="size-6" />
            </div>
            <p className="text-base font-bold text-[#0F172A]">
              Dispensing Queue Clear
            </p>
            <p className="max-w-md text-sm text-[#475569]">
              No patient medicine orders match this view. New doctor
              prescriptions appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {visible.map((rx) => {
              const isOrderBusy = busyKey === `dispense:${rx.id}`;
              const inStockCount = rx.items.length - rx.outOfStockCount;
              const canDispense = busyKey === null;

              return (
                <article
                  key={rx.id}
                  className={`glass-card flex flex-col gap-5 p-6 ${
                    rx.hasOutOfStock ? "ring-[#E11D48]/25" : ""
                  }`}
                >
                  {/* Patient & Order Header */}
                  <header className="flex flex-col justify-between gap-3 border-b border-white/70 pb-4 sm:flex-row sm:items-start">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="inline-flex items-center gap-1.5 text-xl font-bold text-[#0F172A]">
                          <UserRound className="size-5 text-[#00685F]" />
                          {rx.patient.name}
                        </h3>
                        {rx.hasOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-3 py-0.5 text-xs font-bold text-[#881337]">
                            <AlertTriangle className="size-3" />
                            PARTIAL STOCK ({rx.outOfStockCount} OUT OF STOCK)
                          </span>
                        ) : (
                          <span className="rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3 py-0.5 text-xs font-bold text-[#003732]">
                            READY TO DISPENSE
                          </span>
                        )}
                        {rx.appointmentNumber && (
                          <span className="rounded-full border border-white/85 bg-[#E7F2FF]/80 px-3 py-0.5 font-mono text-xs tabular-nums text-[#00476E]">
                            {rx.appointmentNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                        <span className="font-mono">
                          {rx.patient.email.endsWith("@walkin.mediweb.local")
                            ? "Walk-In Patient"
                            : rx.patient.email}
                        </span>
                        {rx.patient.phone && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="size-3" />
                            {rx.patient.phone}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                          <Stethoscope className="size-3.5 text-[#00685F]" />
                          {rx.prescribedBy.name}
                        </span>
                        <span className="font-mono tabular-nums">
                          {new Date(rx.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>

                      <p className="text-sm text-[#475569]">
                        <span className="font-bold text-[#0F172A]">
                          Diagnosis:
                        </span>{" "}
                        {rx.diagnosis}
                        {rx.notes ? (
                          <>
                            {" "}
                            ·{" "}
                            <span className="font-bold text-[#0F172A]">
                              Note:
                            </span>{" "}
                            {rx.notes}
                          </>
                        ) : null}
                      </p>
                    </div>

                    {rx.fileUrl && (
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="glass-btn-secondary shrink-0 px-4 py-2 text-xs"
                      >
                        Prescription Scan
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </header>

                  {/* Unified Patient Medicine List Template */}
                  {rx.items.length === 0 ? (
                    <div className="glass-inset px-4 py-3 text-sm text-[#475569]">
                      Scanned prescription order (no digital medicine rows).
                      Review the attached scan above and click{" "}
                      <strong className="text-[#0F172A]">
                        Dispense This Order
                      </strong>{" "}
                      when ready.
                    </div>
                  ) : (
                    <div className="glass-inset overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-white/75 text-xs font-bold text-[#475569]">
                            <th className="w-12 px-4 py-3">#</th>
                            <th className="px-4 py-3">Medicine &amp; Dosage</th>
                            <th className="px-4 py-3">
                              Frequency &amp; Duration
                            </th>
                            <th className="w-20 px-4 py-3">Qty</th>
                            <th className="w-40 px-4 py-3 text-right">
                              Out of Stock
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/60">
                          {rx.items.map((item, idx) => {
                            const isStockBusy = busyKey === `stock:${item.id}`;
                            return (
                              <tr
                                key={item.id}
                                className={
                                  item.isOutOfStock
                                    ? "bg-[#FFE4E6]/35"
                                    : "transition-colors hover:bg-white/30"
                                }
                              >
                                <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#475569]">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-3.5">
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
                                <td className="px-4 py-3.5 text-sm text-[#0F172A]">
                                  {item.frequency} · {item.duration}
                                </td>
                                <td className="px-4 py-3.5 font-mono text-sm font-bold tabular-nums text-[#0F172A]">
                                  {item.quantity}
                                </td>
                                <td className="px-4 py-3.5 text-right">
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

                  {/* Single Order Dispense Footer */}
                  <footer className="flex flex-col items-stretch justify-between gap-3 pt-1 sm:flex-row sm:items-center">
                    {rx.hasOutOfStock ? (
                      <p className="flex items-center gap-2 text-sm text-[#92400E]">
                        <AlertTriangle className="size-4 shrink-0 text-[#B45309]" />
                        <span>
                          {inStockCount} in-stock medicine(s) will be dispensed;{" "}
                          <strong className="text-[#881337]">
                            {rx.outOfStockCount} out-of-stock medicine(s)
                          </strong>{" "}
                          will show as <strong>Not Received</strong> to the
                          patient.
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-[#003732]">
                        <CheckCircle2 className="size-4 shrink-0 text-[#00685F]" />
                        <span>
                          All {rx.items.length} medicine(s) in stock and ready
                          for full order dispensing.
                        </span>
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={!canDispense}
                      onClick={() => handleDispenseOrder(rx.id)}
                      className="glass-btn-primary shrink-0 px-6 py-2.5 text-sm"
                    >
                      {isOrderBusy ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          Dispensing Order...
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
