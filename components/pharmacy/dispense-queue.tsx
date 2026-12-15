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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  PharmacyPrescriptionRecord,
  PharmacySummary,
} from "@/lib/services/pharmacy-prescriptions";

interface DispenseQueueProps {
  initialPrescriptions: PharmacyPrescriptionRecord[];
  initialSummary: PharmacySummary;
  hospitalName: string;
}

type QueueTab = "ALL" | "READY" | "OUT_OF_STOCK";

export function DispenseQueue({
  initialPrescriptions,
  initialSummary,
  hospitalName,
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
      hint: "Orders with unavailable items",
      icon: AlertTriangle,
      href: "/pharmacy",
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
    <div className="space-y-6">
      {/* Live KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} href={m.href} className="group block">
              <Card className="rounded-2xl border border-surface-border bg-surface py-4 ring-0 transition-colors group-hover:border-brand/40">
                <CardHeader className="flex flex-row items-center justify-between px-5 pb-1">
                  <CardTitle className="text-xs font-medium text-copy-muted">
                    {m.label}
                  </CardTitle>
                  <Icon className="size-4 text-brand" />
                </CardHeader>
                <CardContent className="px-5">
                  <p className="font-mono text-2xl font-semibold text-copy-primary">
                    {m.value}
                  </p>
                  <p className="mt-0.5 text-[11px] text-copy-muted">{m.hint}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Header + Live Auto-Sync */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Pill className="size-4 text-brand" />
            Patient Medicine Orders — {hospitalName}
          </h2>
          <p className="text-xs text-copy-muted">
            Review all medicines for each patient in one template. Tick any
            medicine that is Out of Stock (it will show as{" "}
            <strong className="text-copy-primary">Not Received</strong> to the
            patient), then click{" "}
            <strong className="text-copy-primary">Dispense This Order</strong>.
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
          className="flex items-start gap-2 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-start gap-2 rounded-2xl border border-state-success/40 bg-state-success/10 px-4 py-3 text-xs text-state-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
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
            placeholder="Search patient, doctor, or medicine..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-9 rounded-xl border-surface-border bg-surface pl-8 text-xs text-copy-primary placeholder:text-copy-faint"
          />
        </div>
      </div>

      {/* Unified Patient Order Templates */}
      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <PackageCheck className="mx-auto size-8 text-state-success" />
            <p className="text-base font-semibold text-copy-primary">
              Dispensing Queue Clear
            </p>
            <p className="text-xs text-copy-muted">
              No patient medicine orders match this view. New doctor
              prescriptions appear here automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((rx) => {
            const isOrderBusy = busyKey === `dispense:${rx.id}`;
            const inStockCount = rx.items.length - rx.outOfStockCount;
            const canDispense = busyKey === null;

            return (
              <Card
                key={rx.id}
                className={`rounded-2xl border bg-surface py-5 ring-0 ${
                  rx.hasOutOfStock
                    ? "border-state-error/40"
                    : "border-surface-border"
                }`}
              >
                <CardContent className="space-y-4 px-5">
                  {/* Patient & Order Header */}
                  <div className="flex flex-col justify-between gap-3 border-b border-surface-border pb-3.5 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-base font-semibold text-copy-primary">
                          <UserRound className="size-4 text-brand" />
                          {rx.patient.name}
                        </span>
                        {rx.hasOutOfStock ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-state-error/40 bg-state-error/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-error">
                            <AlertTriangle className="size-3" />
                            OUT OF STOCK ({rx.outOfStockCount})
                          </span>
                        ) : (
                          <span className="rounded-lg border border-state-success/40 bg-state-success/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-state-success">
                            READY TO DISPENSE
                          </span>
                        )}
                        {rx.appointmentNumber && (
                          <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                            {rx.appointmentNumber}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-muted">
                        <span className="font-mono">{rx.patient.email}</span>
                        {rx.patient.phone && (
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Phone className="size-3" />
                            {rx.patient.phone}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Stethoscope className="size-3.5 text-brand" />
                          {rx.prescribedBy.name}
                        </span>
                        <span>
                          {new Date(rx.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </span>
                      </div>

                      <p className="text-xs text-copy-secondary">
                        <span className="font-medium text-copy-primary">
                          Diagnosis:
                        </span>{" "}
                        {rx.diagnosis}
                        {rx.notes ? ` · Note: ${rx.notes}` : ""}
                      </p>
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

                  {/* Unified Patient Medicine List Template */}
                  {rx.items.length === 0 ? (
                    <div className="rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs text-copy-muted">
                      Scanned prescription order (no digital medicine rows).
                      Review the attached scan above and click{" "}
                      <strong className="text-copy-primary">
                        Dispense This Order
                      </strong>{" "}
                      when ready.
                    </div>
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
                              Out of Stock
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-surface-border">
                          {rx.items.map((item, idx) => {
                            const isStockBusy = busyKey === `stock:${item.id}`;
                            return (
                              <tr
                                key={item.id}
                                className={
                                  item.isOutOfStock
                                    ? "bg-state-error/5"
                                    : "hover:bg-elevated/70"
                                }
                              >
                                <td className="px-3.5 py-3 font-mono text-copy-muted">
                                  {idx + 1}
                                </td>
                                <td className="px-3.5 py-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`font-semibold ${
                                        item.isOutOfStock
                                          ? "text-state-error"
                                          : "text-copy-primary"
                                      }`}
                                    >
                                      {item.medicineName}
                                    </span>
                                    <span className="rounded-md border border-brand/30 bg-accent-dim px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand">
                                      {item.dosage}
                                    </span>
                                  </div>
                                  {item.instructions && (
                                    <p className="mt-0.5 text-[11px] text-copy-muted">
                                      {item.instructions}
                                    </p>
                                  )}
                                </td>
                                <td className="px-3.5 py-3 text-copy-secondary">
                                  {item.frequency} · {item.duration}
                                </td>
                                <td className="px-3.5 py-3 font-mono font-semibold text-copy-primary">
                                  {item.quantity}
                                </td>
                                <td className="px-3.5 py-3 text-right">
                                  <label className="inline-flex cursor-pointer items-center justify-end gap-2 select-none">
                                    {isStockBusy ? (
                                      <Loader2 className="size-3.5 animate-spin text-brand" />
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
                                        className="size-4 cursor-pointer rounded border-surface-border accent-state-error"
                                      />
                                    )}
                                    <span
                                      className={`font-mono text-[11px] font-medium ${
                                        item.isOutOfStock
                                          ? "text-state-error"
                                          : "text-copy-muted"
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
                  <div className="flex flex-col items-stretch justify-between gap-3 border-t border-surface-border pt-3 sm:flex-row sm:items-center">
                    {rx.hasOutOfStock ? (
                      <p className="flex items-center gap-1.5 text-xs text-state-warning">
                        <AlertTriangle className="size-4 shrink-0" />
                        <span>
                          {inStockCount} in-stock medicine(s) will be dispensed;{" "}
                          <strong className="text-state-error">
                            {rx.outOfStockCount} out-of-stock medicine(s)
                          </strong>{" "}
                          will show as <strong>Not Received</strong> to the
                          patient.
                        </span>
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-xs text-state-success">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span>
                          All {rx.items.length} medicine(s) in stock and ready
                          for full order dispensing.
                        </span>
                      </p>
                    )}

                    <Button
                      type="button"
                      disabled={!canDispense}
                      onClick={() => handleDispenseOrder(rx.id)}
                      className="h-9 shrink-0 rounded-xl bg-brand px-5 text-xs font-semibold text-primary-foreground hover:bg-brand/90 disabled:opacity-45"
                    >
                      {isOrderBusy ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          Dispensing Order...
                        </>
                      ) : (
                        <>
                          <PackageCheck className="size-3.5" />
                          Dispense This Order
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
