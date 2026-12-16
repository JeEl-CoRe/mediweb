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
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  ReceptionistAppointmentItem,
  StatusUpdateResult,
} from "@/lib/services/receptionist-appointments";

interface AppointmentQueueProps {
  initialAppointments: ReceptionistAppointmentItem[];
  initialAvailableBeds: number;
  initialActiveCodes: number;
  receptionistName?: string;
}

type StatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "COMPLETED" | "CLOSED";
type TypeFilter = "ALL" | "DOCTOR" | "BED";

const STATUS_BADGE: Record<ReceptionistAppointmentItem["status"], string> = {
  PENDING: "border-[#B45309]/35 bg-amber-50/85 text-[#92400E]",
  ACCEPTED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  COMPLETED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  REJECTED: "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]",
  CANCELLED: "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]",
};

export function AppointmentQueue({
  initialAppointments,
  initialAvailableBeds,
  initialActiveCodes,
  receptionistName = "Front Desk",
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
    <div className="space-y-9">
      {/* Stitch Editorial Welcome + KPI Strip */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="editorial-display text-balance">
            Front desk,{" "}
            <span className="italic text-[#00685F]">{receptionistName}.</span>
          </h1>
          <p className="max-w-prose text-base text-[#475569]">
            Triage incoming doctor and bed bookings, manage hospital patient
            records, upload documents, and monitor live bed capacity.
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
                <p className="font-heading text-[34px] leading-none font-semibold tabular-nums text-[#0F172A]">
                  {m.value}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Appointment Queue Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="editorial-heading">Appointment Queue</h2>
            <p className="text-sm text-[#475569]">
              Accept, reject, cancel, and update incoming doctor and bed
              bookings.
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

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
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
                className={`px-3.5 py-1.5 text-xs ${
                  statusFilter === tab.id
                    ? "glass-pill-active"
                    : "glass-pill-idle"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-full border border-white/80 bg-white/30 p-1 backdrop-blur-md">
            {(["ALL", "DOCTOR", "BED"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                  typeFilter === t
                    ? "bg-white/80 text-[#0F172A] shadow-sm"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {t === "ALL" ? "All Types" : t === "DOCTOR" ? "Doctors" : "Beds"}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
              <ClipboardCheck className="size-5" />
            </div>
            <p className="text-base font-bold text-[#0F172A]">
              No Bookings in This View
            </p>
            <p className="max-w-md text-sm text-[#475569]">
              Incoming doctor and bed booking requests from patients appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((appt) => {
              const isBusy = busyId === appt.id;
              const formattedDate = new Date(appt.scheduledAt).toLocaleString(
                "en-IN",
                { dateStyle: "medium", timeStyle: "short" }
              );
              const isActionable =
                appt.status === "PENDING" || appt.status === "ACCEPTED";

              return (
                <article
                  key={appt.id}
                  className="glass-card space-y-4 p-6"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-0.5 font-mono text-xs font-medium tabular-nums text-[#003732]">
                          {appt.appointmentNumber}
                        </span>
                        <span
                          className={`rounded-full border px-3 py-0.5 text-xs font-bold ${STATUS_BADGE[appt.status]}`}
                        >
                          {appt.status}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/50 px-3 py-0.5 text-xs font-bold text-[#475569]">
                          {appt.type === "DOCTOR" ? (
                            <Stethoscope className="size-3 text-[#00685F]" />
                          ) : (
                            <BedDouble className="size-3 text-[#00685F]" />
                          )}
                          {appt.type === "DOCTOR"
                            ? "Doctor Appointment"
                            : "Bed Booking"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <Link
                          href={`/receptionist/patients/${appt.patient.id}`}
                          className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] hover:text-[#00685F]"
                        >
                          <UserRound className="size-4 text-[#00685F]" />
                          {appt.patient.name}
                        </Link>
                        <span className="font-mono text-xs text-[#475569]">
                          {appt.patient.email}
                        </span>
                        {appt.patient.phone && (
                          <span className="flex items-center gap-1 font-mono text-xs text-[#475569]">
                            <Phone className="size-3" />
                            {appt.patient.phone}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-bold text-[#0F172A]">
                        {appt.type === "DOCTOR" && appt.doctor
                          ? `${appt.doctor.name} (${appt.doctor.specialization}) · ₹${appt.doctor.consultationFee}`
                          : appt.type === "BED" && appt.bed
                            ? `${appt.bed.label} · ₹${appt.bed.pricePerDay}/day (${appt.bed.availableCount}/${appt.bed.totalCount} available)`
                            : "Booking details"}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="size-3.5 text-[#00685F]" />
                          {formattedDate}
                        </span>
                        {appt.reason && (
                          <span>
                            <strong className="text-[#0F172A]">Reason:</strong>{" "}
                            {appt.reason}
                          </span>
                        )}
                        {appt.notes && (
                          <span>
                            <strong className="text-[#0F172A]">
                              Desk Note:
                            </strong>{" "}
                            {appt.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/receptionist/patients/${appt.patient.id}`}
                      className="glass-btn-secondary shrink-0 px-4 py-2 text-xs"
                    >
                      Patient History
                    </Link>
                  </div>

                  {isActionable && (
                    <div className="flex flex-col gap-2.5 border-t border-white/70 pt-4 sm:flex-row sm:items-center">
                      <input
                        placeholder="Optional desk note (e.g. token confirmed / reason for rejection)..."
                        value={notesById[appt.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        className="glass-input h-10 flex-1 px-4 text-sm"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        {appt.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusAction(appt.id, "ACCEPTED")
                              }
                              className="glass-btn-primary h-10 px-4 text-xs"
                            >
                              {isBusy ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="size-3.5" />
                              )}
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusAction(appt.id, "REJECTED")
                              }
                              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/80 px-4 text-xs font-bold text-[#881337] transition-colors hover:bg-[#FFE4E6] disabled:opacity-50"
                            >
                              <XCircle className="size-3.5" />
                              Reject
                            </button>
                          </>
                        )}

                        {appt.status === "ACCEPTED" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleStatusAction(appt.id, "COMPLETED")
                            }
                            className="glass-btn-primary h-10 px-4 text-xs"
                          >
                            {isBusy ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <ClipboardCheck className="size-3.5" />
                            )}
                            {appt.type === "BED"
                              ? "Discharge & Free Bed"
                              : "Mark Completed"}
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleStatusAction(appt.id, "CANCELLED")
                          }
                          className="glass-btn-secondary h-10 px-4 text-xs hover:border-[#E11D48]/35 hover:text-[#881337]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
