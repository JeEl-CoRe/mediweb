"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Loader2,
  Phone,
  Pill,
  UserRound,
  Users,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  DoctorAppointmentItem,
  DoctorQueueSummary,
} from "@/lib/services/doctor-appointments";

interface ConsultationQueueProps {
  initialAppointments: DoctorAppointmentItem[];
  initialSummary: DoctorQueueSummary;
  doctorName: string;
  hospitalName: string;
}

type StatusTab = "ACCEPTED" | "ALL" | "COMPLETED" | "PENDING";

const STATUS_BADGE: Record<DoctorAppointmentItem["status"], string> = {
  ACCEPTED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  PENDING: "border-[#B45309]/35 bg-amber-50/85 text-[#92400E]",
  COMPLETED: "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]",
  REJECTED: "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]",
  CANCELLED: "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]",
};

export function ConsultationQueue({
  initialAppointments,
  initialSummary,
  doctorName,
  hospitalName,
}: ConsultationQueueProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<DoctorAppointmentItem[]>(initialAppointments);
  const [summary, setSummary] =
    React.useState<DoctorQueueSummary>(initialSummary);
  const [tab, setTab] = React.useState<StatusTab>("ACCEPTED");
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const syncQueue = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/doctor/appointments", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      appointments?: DoctorAppointmentItem[];
      summary?: DoctorQueueSummary;
    };
    if (data.appointments) setAppointments(data.appointments);
    if (data.summary) setSummary(data.summary);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncQueue,
    intervalMs: 5000,
  });

  const visible = appointments.filter((item) => {
    if (tab === "ALL") return true;
    return item.status === tab;
  });

  async function handleComplete(appointmentId: string): Promise<void> {
    setError(null);
    setFeedback(null);
    setBusyId(appointmentId);

    try {
      const res = await fetch(
        `/api/doctor/appointments/${appointmentId}/complete`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: notesById[appointmentId] ?? "" }),
        }
      );
      const data = (await res.json()) as {
        appointmentNumber?: string;
        status?: "COMPLETED";
        notes?: string | null;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to mark consultation completed.");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? { ...a, status: "COMPLETED", notes: data.notes ?? a.notes }
            : a
        )
      );
      setFeedback(
        `${data.appointmentNumber ?? "Consultation"} marked COMPLETED — synced live to Patient and Receptionist portals.`
      );
      void syncQueue();
      router.refresh();
    } catch {
      setError("Network error while completing consultation.");
    } finally {
      setBusyId(null);
    }
  }

  const metrics = [
    {
      label: "Accepted Queue",
      value: summary.acceptedCount,
      hint: "Ready for consultation",
      icon: CalendarCheck2,
      href: "/doctor",
    },
    {
      label: "Completed Visits",
      value: summary.completedCount,
      hint: "Logged consultations",
      icon: Clock,
      href: "/doctor",
    },
    {
      label: "Assigned Patients",
      value: summary.assignedPatientsCount,
      hint: "Scoped to your practice",
      icon: Users,
      href: "/doctor/patients",
    },
    {
      label: "Issued Prescriptions",
      value: summary.issuedPrescriptionsCount,
      hint: "Routed to hospital pharmacy",
      icon: Pill,
      href: "/doctor/prescriptions",
    },
  ];

  return (
    <div className="space-y-9">
      {/* Stitch Editorial Welcome + KPI Strip */}
      <section className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="editorial-display text-balance">
            Welcome, <span className="italic text-[#00685F]">{doctorName}.</span>
          </h1>
          <p className="max-w-prose text-base text-[#475569]">
            Review confirmed consultations, inspect patient clinical history,
            publish medical reports, and route prescriptions directly to your
            hospital pharmacy.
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

      {/* Consultation Queue Section */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 className="editorial-heading">
              Consultation Queue — {doctorName}
            </h2>
            <p className="text-sm text-[#475569]">
              {hospitalName} · Only appointments assigned to you appear here.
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

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: "ACCEPTED",
                label: `Ready / Accepted (${appointments.filter((a) => a.status === "ACCEPTED").length})`,
              },
              { id: "ALL", label: `All (${appointments.length})` },
              {
                id: "COMPLETED",
                label: `Completed (${appointments.filter((a) => a.status === "COMPLETED").length})`,
              },
              {
                id: "PENDING",
                label: `Awaiting Desk (${appointments.filter((a) => a.status === "PENDING").length})`,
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

        {/* Appointment Cards */}
        {visible.length === 0 ? (
          <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
              <ClipboardCheck className="size-5" />
            </div>
            <p className="text-base font-bold text-[#0F172A]">
              No Appointments in This View
            </p>
            <p className="max-w-md text-sm text-[#475569]">
              Receptionist-accepted appointments for your practice appear here
              automatically via Live Auto-Sync.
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
              const hasAllergyAlert =
                Boolean(appt.patient.allergies) &&
                appt.patient.allergies!.toLowerCase() !== "none reported" &&
                appt.patient.allergies!.toLowerCase() !== "none";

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
                        {appt.patient.bloodGroup && (
                          <span className="rounded-full border border-white/80 bg-white/50 px-2.5 py-0.5 font-mono text-xs text-[#475569]">
                            Blood: {appt.patient.bloodGroup}
                          </span>
                        )}
                        {appt.prescriptionsCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/85 bg-[#E7F2FF]/80 px-2.5 py-0.5 font-mono text-xs text-[#00476E]">
                            <Pill className="size-3" />
                            {appt.prescriptionsCount} Rx
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <Link
                          href={`/doctor/patients/${appt.patient.id}`}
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

                      {hasAllergyAlert && (
                        <p className="inline-flex items-center gap-1.5 rounded-full border border-[#B45309]/35 bg-amber-50/85 px-3 py-0.5 text-xs font-bold text-[#92400E]">
                          <AlertTriangle className="size-3.5 shrink-0" />
                          Allergies: {appt.patient.allergies}
                        </p>
                      )}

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
                            <strong className="text-[#0F172A]">Notes:</strong>{" "}
                            {appt.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        href={`/doctor/patients/${appt.patient.id}`}
                        className="glass-btn-secondary px-3.5 py-2 text-xs"
                      >
                        Patient History
                      </Link>
                      <Link
                        href={`/doctor/reports?patientId=${appt.patient.id}`}
                        className="glass-btn-secondary px-3.5 py-2 text-xs"
                      >
                        <FileText className="size-3.5 text-[#00685F]" />
                        Write Report
                      </Link>
                      <Link
                        href={`/doctor/prescriptions?patientId=${appt.patient.id}&appointmentId=${appt.id}`}
                        className="glass-btn-primary px-4 py-2 text-xs"
                      >
                        <Pill className="size-3.5" />
                        Write Rx
                      </Link>
                    </div>
                  </div>

                  {appt.status === "ACCEPTED" && (
                    <div className="flex flex-col gap-2.5 border-t border-white/70 pt-4 sm:flex-row sm:items-center">
                      <input
                        placeholder="Optional consultation summary / follow-up notes..."
                        value={notesById[appt.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        className="glass-input h-10 flex-1 px-4 text-sm"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleComplete(appt.id)}
                        className="glass-btn-primary h-10 px-5 text-xs"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ClipboardCheck className="size-3.5" />
                        )}
                        Mark Completed
                      </button>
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
