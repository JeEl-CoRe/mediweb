"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Building2,
  Calendar,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Stethoscope,
  Users,
  XCircle,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getBedCategoryLabel } from "@/lib/beds";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PatientAppointmentItem } from "@/lib/services/patient-appointments";

interface AppointmentsListProps {
  initialAppointments: PatientAppointmentItem[];
}

type StatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "COMPLETED" | "CLOSED";

const STATUS_BADGE_STYLES: Record<PatientAppointmentItem["status"], string> = {
  PENDING: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  ACCEPTED: "border-state-success/40 bg-state-success/10 text-state-success",
  COMPLETED: "border-brand/40 bg-accent-dim text-brand",
  REJECTED: "border-state-error/40 bg-state-error/10 text-state-error",
  CANCELLED: "border-surface-border bg-elevated text-copy-muted",
};

export function AppointmentsList({
  initialAppointments,
}: AppointmentsListProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<PatientAppointmentItem[]>(initialAppointments);
  const [filter, setFilter] = React.useState<StatusFilter>("ALL");
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const syncAppointments = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/appointments", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      appointments?: PatientAppointmentItem[];
    };
    if (data.appointments) {
      setAppointments(data.appointments);
    }
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncAppointments,
    intervalMs: 5000,
  });

  const visible = appointments.filter((item) => {
    if (filter === "ALL") return true;
    if (filter === "CLOSED") {
      return item.status === "REJECTED" || item.status === "CANCELLED";
    }
    return item.status === filter;
  });

  async function handleCancel(id: string): Promise<void> {
    setError(null);
    setCancellingId(id);

    try {
      const res = await fetch(`/api/appointments/${id}/cancel`, {
        method: "PATCH",
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Unable to cancel appointment.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "CANCELLED" } : a))
      );
      router.refresh();
    } catch {
      setError("Network error while cancelling appointment.");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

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
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab.id
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
          <Link
            href="/patient"
            className="inline-flex h-9 items-center rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
          >
            + Book New Appointment
          </Link>
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <Calendar className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Appointments Found
            </p>
            <p className="text-xs text-copy-muted">
              Discover a connected hospital within 30 km to book a doctor
              consultation or hospital bed.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((appt) => {
            const formattedDate =
              appt.type === "DOCTOR"
                ? new Date(appt.scheduledAt).toLocaleDateString("en-IN", {
                    dateStyle: "medium",
                  })
                : new Date(appt.scheduledAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  });

            return (
              <Card
                key={appt.id}
                className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
              >
                <CardContent className="flex flex-col justify-between gap-4 px-5 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-brand/30 bg-accent-dim px-2.5 py-0.5 font-mono text-xs font-semibold text-brand">
                        {appt.appointmentNumber}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-medium ${STATUS_BADGE_STYLES[appt.status]}`}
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
                          ? "Doctor Consultation"
                          : "Hospital Bed"}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-copy-primary">
                        <Building2 className="size-4 text-brand" />
                        {appt.hospital.name}
                      </h3>
                      <p className="text-xs text-copy-secondary">
                        {appt.type === "DOCTOR" && appt.doctor
                          ? `${appt.doctor.name} (${appt.doctor.specialization}) · ₹${appt.doctor.consultationFee}`
                          : appt.type === "BED" && appt.bed
                            ? `${getBedCategoryLabel(appt.bed.type)} (${appt.bed.ward ?? "Ward"}) · ₹${appt.bed.pricePerDay}/day`
                            : "Booking details linked"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-muted">
                      <span className="flex items-center gap-1">
                        <Calendar className="size-3.5 text-brand" />
                        {formattedDate}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {appt.hospital.area}, {appt.hospital.city}
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="size-3" />
                        {appt.hospital.phone}
                      </span>
                    </div>

                    {appt.queue && (
                      <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-accent-dim px-3 py-1.5 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-brand">
                          <Users className="size-3.5" />
                          Queue #{appt.queue.queueNumber}
                        </span>
                        <span className="text-copy-secondary">
                          {appt.queue.aheadCount === 0
                            ? "You're Next! (0 ahead)"
                            : `${appt.queue.aheadCount} appointment(s) before you`}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-state-success">
                          <Clock className="size-3" />
                          {appt.queue.estimatedWaitMinutes === 0
                            ? "Ready Now"
                            : appt.queue.isToday && appt.queue.estimatedTurnIso
                              ? `~${appt.queue.estimatedWaitMinutes} mins (Est. ${new Date(
                                  appt.queue.estimatedTurnIso
                                ).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })})`
                              : `Est. ~${appt.queue.estimatedWaitMinutes} mins wait`}
                        </span>
                      </div>
                    )}

                    {appt.reason && (
                      <p className="text-xs text-copy-muted">
                        Reason: <span className="text-copy-secondary">{appt.reason}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {appt.status === "PENDING" && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={cancellingId === appt.id}
                        onClick={() => handleCancel(appt.id)}
                        className="h-9 rounded-xl px-3.5 text-xs font-medium"
                      >
                        {cancellingId === appt.id ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <XCircle className="size-3.5" />
                        )}
                        Cancel Request
                      </Button>
                    )}
                    <Link
                      href={`/patient/hospitals/${appt.hospital.id}`}
                      className="inline-flex h-9 items-center rounded-xl border border-surface-border bg-elevated px-3.5 text-xs font-medium text-copy-secondary hover:border-brand/40 hover:text-brand"
                    >
                      Hospital Details
                    </Link>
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
