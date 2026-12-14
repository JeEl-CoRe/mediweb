"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  KeyRound,
  Loader2,
  Phone,
  Stethoscope,
  UserRound,
  XCircle,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  ReceptionistAppointmentItem,
  StatusUpdateResult,
} from "@/lib/services/receptionist-appointments";

interface AppointmentQueueProps {
  initialAppointments: ReceptionistAppointmentItem[];
  initialAvailableBeds: number;
  initialActiveCodes: number;
}

type StatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "COMPLETED" | "CLOSED";
type TypeFilter = "ALL" | "DOCTOR" | "BED";

const STATUS_BADGE: Record<ReceptionistAppointmentItem["status"], string> = {
  PENDING: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  ACCEPTED: "border-state-success/40 bg-state-success/10 text-state-success",
  COMPLETED: "border-brand/40 bg-accent-dim text-brand",
  REJECTED: "border-state-error/40 bg-state-error/10 text-state-error",
  CANCELLED: "border-surface-border bg-elevated text-copy-muted",
};

export function AppointmentQueue({
  initialAppointments,
  initialAvailableBeds,
  initialActiveCodes,
}: AppointmentQueueProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<ReceptionistAppointmentItem[]>(initialAppointments);
  const [availableBeds, setAvailableBeds] =
    React.useState<number>(initialAvailableBeds);
  const [activeCodes, setActiveCodes] =
    React.useState<number>(initialActiveCodes);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>("ALL");
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const fetchLatestQueue = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/receptionist/appointments", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      appointments?: ReceptionistAppointmentItem[];
      summary?: { availableBeds: number; activeCodes: number };
    };
    if (data.appointments) {
      setAppointments(data.appointments);
    }
    if (data.summary) {
      setAvailableBeds(data.summary.availableBeds);
      setActiveCodes(data.summary.activeCodes);
    }
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: fetchLatestQueue,
    intervalMs: 5000,
  });

  const pendingCount = appointments.filter((a) => a.status === "PENDING").length;
  const acceptedCount = appointments.filter(
    (a) => a.status === "ACCEPTED"
  ).length;

  const metrics = [
    {
      label: "Pending Requests",
      value: pendingCount,
      icon: Clock,
      href: "/receptionist",
    },
    {
      label: "Accepted Bookings",
      value: acceptedCount,
      icon: ClipboardList,
      href: "/receptionist",
    },
    {
      label: "Available Beds",
      value: availableBeds,
      icon: BedDouble,
      href: "/receptionist/beds",
    },
    {
      label: "Active Invite Codes",
      value: activeCodes,
      icon: KeyRound,
      href: "/receptionist/hospital",
    },
  ];

  const visible = appointments.filter((item) => {
    if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
    if (statusFilter === "ALL") return true;
    if (statusFilter === "CLOSED") {
      return item.status === "REJECTED" || item.status === "CANCELLED";
    }
    return item.status === statusFilter;
  });

  async function handleStatusAction(
    appointmentId: string,
    nextStatus: "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED"
  ): Promise<void> {
    setError(null);
    setFeedback(null);
    setBusyId(appointmentId);

    try {
      const res = await fetch(
        `/api/receptionist/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: nextStatus,
            notes: notesById[appointmentId] ?? "",
          }),
        }
      );
      const data = (await res.json()) as StatusUpdateResult & {
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to update appointment status.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) => {
          const updatedBed =
            a.bed && data.bedSync && a.bed.id === data.bedSync.bedId
              ? {
                  ...a.bed,
                  status: data.bedSync.newBedStatus,
                  availableCount: data.bedSync.availableCount,
                  occupiedCount: data.bedSync.occupiedCount,
                  totalCount: data.bedSync.totalCount,
                }
              : a.bed;

          if (a.id !== appointmentId) {
            return updatedBed === a.bed ? a : { ...a, bed: updatedBed };
          }
          return {
            ...a,
            status: data.status,
            notes: data.notes,
            bed: updatedBed,
          };
        })
      );

      const bedNote = data.bedSync
        ? ` · ${data.bedSync.categoryLabel} updated to ${data.bedSync.availableCount}/${data.bedSync.totalCount} available`
        : "";
      setFeedback(
        `${data.appointmentNumber} marked ${data.status}${bedNote} (reflected live on Patient portal).`
      );
      void fetchLatestQueue();
      router.refresh();
    } catch {
      setError("Network error while updating appointment status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Live KPI Summary Strip */}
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
                  <p className="font-mono text-xl font-semibold text-copy-primary">
                    {m.value}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="space-y-4">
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

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: `All (${appointments.length})` },
              {
                id: "PENDING",
                label: `Pending (${appointments.filter((a) => a.status === "PENDING").length})`,
              },
              {
                id: "ACCEPTED",
                label: `Accepted (${appointments.filter((a) => a.status === "ACCEPTED").length})`,
              },
              {
                id: "COMPLETED",
                label: `Completed (${appointments.filter((a) => a.status === "COMPLETED").length})`,
              },
              {
                id: "CLOSED",
                label: `Rejected / Cancelled (${appointments.filter((a) => a.status === "REJECTED" || a.status === "CANCELLED").length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.id
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5">
            {(["ALL", "DOCTOR", "BED"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  typeFilter === t
                    ? "border-brand bg-accent-dim text-brand"
                    : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
                }`}
              >
                {t === "ALL" ? "All Types" : t === "DOCTOR" ? "Doctors" : "Beds"}
              </button>
            ))}
          </div>
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <ClipboardCheck className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Bookings in This View
            </p>
            <p className="text-xs text-copy-muted">
              Incoming doctor and bed booking requests from patients appear here
              automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((appt) => {
            const isBusy = busyId === appt.id;
            const formattedDate = new Date(appt.scheduledAt).toLocaleString(
              "en-IN",
              { dateStyle: "medium", timeStyle: "short" }
            );
            const isActionable =
              appt.status === "PENDING" || appt.status === "ACCEPTED";

            return (
              <Card
                key={appt.id}
                className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
              >
                <CardContent className="space-y-3.5 px-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg border border-brand/30 bg-accent-dim px-2.5 py-0.5 font-mono text-xs font-semibold text-brand">
                          {appt.appointmentNumber}
                        </span>
                        <span
                          className={`rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-medium ${STATUS_BADGE[appt.status]}`}
                        >
                          {appt.status}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-elevated px-2 py-0.5 text-[11px] text-copy-secondary">
                          {appt.type === "DOCTOR" ? (
                            <Stethoscope className="size-3 text-brand" />
                          ) : (
                            <BedDouble className="size-3 text-brand" />
                          )}
                          {appt.type === "DOCTOR"
                            ? "Doctor Appointment"
                            : "Bed Booking"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <Link
                          href={`/receptionist/patients/${appt.patient.id}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-copy-primary hover:text-brand"
                        >
                          <UserRound className="size-3.5 text-brand" />
                          {appt.patient.name}
                        </Link>
                        <span className="font-mono text-copy-muted">
                          {appt.patient.email}
                        </span>
                        {appt.patient.phone && (
                          <span className="flex items-center gap-1 font-mono text-copy-muted">
                            <Phone className="size-3" />
                            {appt.patient.phone}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-copy-secondary">
                        {appt.type === "DOCTOR" && appt.doctor
                          ? `${appt.doctor.name} (${appt.doctor.specialization}) · ₹${appt.doctor.consultationFee}`
                          : appt.type === "BED" && appt.bed
                            ? `${appt.bed.label} · ₹${appt.bed.pricePerDay}/day (${appt.bed.availableCount}/${appt.bed.totalCount} available)`
                            : "Booking details"}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-muted">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5 text-brand" />
                          {formattedDate}
                        </span>
                        {appt.reason && <span>Reason: {appt.reason}</span>}
                        {appt.notes && (
                          <span className="text-copy-secondary">
                            Desk Note: {appt.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/receptionist/patients/${appt.patient.id}`}
                      className="inline-flex h-8 shrink-0 items-center rounded-xl border border-surface-border bg-elevated px-3 text-xs font-medium text-copy-secondary hover:border-brand/40 hover:text-brand"
                    >
                      Patient History
                    </Link>
                  </div>

                  {isActionable && (
                    <div className="flex flex-col gap-2 border-t border-surface-border pt-3 sm:flex-row sm:items-center">
                      <Input
                        placeholder="Optional desk note (e.g. token confirmed / reason for rejection)..."
                        value={notesById[appt.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        className="h-9 flex-1 rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        {appt.status === "PENDING" && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusAction(appt.id, "ACCEPTED")
                              }
                              className="h-9 rounded-xl bg-brand px-3.5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                            >
                              {isBusy ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="size-3.5" />
                              )}
                              Accept
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusAction(appt.id, "REJECTED")
                              }
                              className="h-9 rounded-xl px-3.5 text-xs font-semibold"
                            >
                              <XCircle className="size-3.5" />
                              Reject
                            </Button>
                          </>
                        )}

                        {appt.status === "ACCEPTED" && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              handleStatusAction(appt.id, "COMPLETED")
                            }
                            className="h-9 rounded-xl bg-brand px-3.5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                          >
                            {isBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <ClipboardCheck className="size-3.5" />
                            )}
                            {appt.type === "BED"
                              ? "Discharge & Free Bed"
                              : "Mark Completed"}
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() =>
                            handleStatusAction(appt.id, "CANCELLED")
                          }
                          className="h-9 rounded-xl border-surface-border bg-elevated px-3 text-xs text-copy-secondary hover:text-state-error"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
