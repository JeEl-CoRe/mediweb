"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Building2,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { getBedCategoryLabel } from "@/lib/beds";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PatientAppointmentItem } from "@/lib/services/patient-appointments";

interface AppointmentsListProps {
  initialAppointments: PatientAppointmentItem[];
}

type StatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "COMPLETED" | "CLOSED";

const STATUS_BADGE_STYLES: Record<PatientAppointmentItem["status"], string> = {
  PENDING: "border-[#B45309]/30 bg-amber-50/85 text-[#92400E]",
  ACCEPTED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  COMPLETED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  REJECTED: "border-[#E11D48]/30 bg-[#FFE4E6]/85 text-[#881337]",
  CANCELLED: "border-[#E11D48]/30 bg-[#FFE4E6]/85 text-[#881337]",
};

export function AppointmentsList({
  initialAppointments,
}: AppointmentsListProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<PatientAppointmentItem[]>(initialAppointments);
  const [filter, setFilter] = React.useState<StatusFilter>("ALL");
  const [query, setQuery] = React.useState("");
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
    if (filter === "CLOSED") {
      if (item.status !== "REJECTED" && item.status !== "CANCELLED") {
        return false;
      }
    } else if (filter !== "ALL" && item.status !== filter) {
      return false;
    }

    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      item.appointmentNumber,
      item.hospital.name,
      item.hospital.area,
      item.hospital.city,
      item.doctor?.name ?? "",
      item.doctor?.specialization ?? "",
      item.bed?.ward ?? "",
      item.reason ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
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
    <section className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Cardless Floating Search & Icon Tab Header */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
            <input
              type="search"
              placeholder="Search hospital, doctor, token, or reason..."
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

          <Link
            href="/patient"
            className="glass-btn-solid h-12 shrink-0 px-5 text-sm sm:h-[52px]"
          >
            <Plus className="size-4" />
            Book New
          </Link>
        </div>

        {/* Horizontal Icon Status Tabs with Bottom Divider Line */}
        <div className="border-b border-slate-300/50">
          <div
            role="tablist"
            aria-label="Appointment status"
            className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-9"
          >
            {(
              [
                {
                  id: "ALL",
                  label: "All",
                  count: appointments.length,
                  icon: Sparkles,
                },
                {
                  id: "PENDING",
                  label: "Pending",
                  count: appointments.filter((a) => a.status === "PENDING")
                    .length,
                  icon: Clock,
                },
                {
                  id: "ACCEPTED",
                  label: "Accepted",
                  count: appointments.filter((a) => a.status === "ACCEPTED")
                    .length,
                  icon: CalendarCheck2,
                },
                {
                  id: "COMPLETED",
                  label: "Completed",
                  count: appointments.filter((a) => a.status === "COMPLETED")
                    .length,
                  icon: ClipboardCheck,
                },
                {
                  id: "CLOSED",
                  label: "Cancelled",
                  count: appointments.filter(
                    (a) => a.status === "REJECTED" || a.status === "CANCELLED"
                  ).length,
                  icon: XCircle,
                },
              ] as const
            ).map((tabItem) => {
              const Icon = tabItem.icon;
              const isActive = filter === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setFilter(tabItem.id)}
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
                      {tabItem.label}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-[#00685F]/15 text-[#003732]"
                          : "bg-white/65 text-[#64748B]"
                      }`}
                    >
                      {tabItem.count}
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

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/30 bg-[#FFE4E6]/85 px-4 py-3 text-xs font-bold text-[#881337]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
          <span>{error}</span>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Calendar className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Appointments Found
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Discover a connected hospital within 30 km to book a doctor
            consultation or hospital bed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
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
              <article
                key={appt.id}
                className="glass-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-0.5 font-mono text-xs font-medium tabular-nums text-[#003732]">
                      {appt.appointmentNumber}
                    </span>
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-bold ${STATUS_BADGE_STYLES[appt.status]}`}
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
                        ? "Doctor Consultation"
                        : "Hospital Bed"}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <h3 className="flex items-center gap-1.5 text-base font-bold text-[#0F172A]">
                      <Building2 className="size-4 text-[#00685F]" />
                      {appt.hospital.name}
                    </h3>
                    <p className="text-sm text-[#475569]">
                      {appt.type === "DOCTOR" && appt.doctor
                        ? `${appt.doctor.name} (${appt.doctor.specialization}) · ₹${appt.doctor.consultationFee}`
                        : appt.type === "BED" && appt.bed
                          ? `${getBedCategoryLabel(appt.bed.type)} (${appt.bed.ward ?? "Ward"}) · ₹${appt.bed.pricePerDay}/day`
                          : "Booking details linked"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5 text-[#00685F]" />
                      {formattedDate}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="size-3.5" />
                      {appt.hospital.area}, {appt.hospital.city}
                    </span>
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <Phone className="size-3" />
                      {appt.hospital.phone}
                    </span>
                  </div>

                  {appt.queue && (
                    <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-[#00685F]/30 bg-[#E6F4F1]/80 px-3.5 py-2 text-xs backdrop-blur-md">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#003732]">
                        <Users className="size-3.5 text-[#00685F]" />
                        Queue #{appt.queue.queueNumber}
                      </span>
                      <span className="font-bold text-[#0F172A]">
                        {appt.queue.aheadCount === 0
                          ? "You're Next! (0 ahead)"
                          : `${appt.queue.aheadCount} appointment(s) before you`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#047857]">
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
                    <p className="text-xs text-[#475569]">
                      <span className="font-bold text-[#0F172A]">Reason:</span>{" "}
                      {appt.reason}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {appt.status === "PENDING" && (
                    <button
                      type="button"
                      disabled={cancellingId === appt.id}
                      onClick={() => handleCancel(appt.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E11D48]/35 bg-[#FFE4E6]/80 px-4 py-2 text-xs font-bold text-[#881337] transition-colors hover:bg-[#FFE4E6] disabled:opacity-60"
                    >
                      {cancellingId === appt.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <XCircle className="size-3.5" />
                      )}
                      Cancel Request
                    </button>
                  )}
                  <Link
                    href={`/patient/hospitals/${appt.hospital.id}`}
                    className="glass-btn-secondary px-4 py-2 text-xs"
                  >
                    Hospital Details
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
