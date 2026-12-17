"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Phone,
  Pill,
  UserRound,
} from "lucide-react";
import { ActiveConsultationWorkspace } from "@/components/doctor/active-consultation-workspace";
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
  todayIsoDate: string;
}

type StatusTab = "CURRENT" | "COMPLETED";

export function ConsultationQueue({
  initialAppointments,
  initialSummary,
  doctorName,
  hospitalName,
  todayIsoDate,
}: ConsultationQueueProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<DoctorAppointmentItem[]>(initialAppointments);
  const [summary, setSummary] =
    React.useState<DoctorQueueSummary>(initialSummary);
  const [tab, setTab] = React.useState<StatusTab>("CURRENT");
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

  // Backend strictly returns at most ONE ACCEPTED appointment (#1 FIFO current patient)
  const currentPatient =
    appointments.find((item) => item.status === "ACCEPTED") ?? null;
  const completedList = appointments.filter(
    (item) => item.status === "COMPLETED"
  );

  async function handleConsultationCompleted(message: string): Promise<void> {
    setFeedback(message);
    await syncQueue();
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-5">
      {/* Compact Consultation Header & Tabs so Patient Table sits immediately at the top */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h1 className="font-heading text-2xl font-semibold text-[#0F172A] sm:text-3xl">
            Consultation Room —{" "}
            <span className="italic text-[#00685F]">{doctorName}</span>
          </h1>
          <p className="text-xs text-[#475569] sm:text-sm">
            {hospitalName} · {summary.acceptedCount} in queue (
            {summary.waitingAfterCurrentCount} waiting outside) ·{" "}
            {summary.completedCount} completed ·{" "}
            {summary.issuedPrescriptionsCount} Rx issued
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("CURRENT")}
            className={`px-4 py-1.5 text-xs ${
              tab === "CURRENT" ? "glass-pill-active" : "glass-pill-idle"
            }`}
          >
            Current Patient ({currentPatient ? 1 : 0})
          </button>
          <button
            type="button"
            onClick={() => setTab("COMPLETED")}
            className={`px-4 py-1.5 text-xs ${
              tab === "COMPLETED" ? "glass-pill-active" : "glass-pill-idle"
            }`}
          >
            Completed ({completedList.length})
          </button>
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
        </div>
      </section>

      {feedback && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/90 px-4 py-3 text-xs font-bold text-[#003732] sm:text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Main Content */}
      {tab === "CURRENT" ? (
        currentPatient ? (
          <div className="space-y-4">
            <ActiveConsultationWorkspace
              key={currentPatient.id}
              appointment={currentPatient}
              todayIsoDate={todayIsoDate}
              waitingAfterCurrentCount={summary.waitingAfterCurrentCount}
              onCompleted={handleConsultationCompleted}
            />

            {/* Privacy-preserving waiting queue counter (NO next-patient PII shown!) */}
            <div className="glass-inset flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs text-[#475569]">
              <div className="flex items-center gap-2 font-bold text-[#0F172A]">
                <Lock className="size-3.5 text-[#00685F]" />
                {summary.waitingAfterCurrentCount > 0 ? (
                  <span>
                    {summary.waitingAfterCurrentCount} more patient(s) waiting
                    in the reception area
                  </span>
                ) : (
                  <span>No other patients waiting after this consultation</span>
                )}
              </div>
              {summary.waitingAfterCurrentCount > 0 && (
                <span>
                  Click <strong>Mark as Complete &amp; Call Next</strong> above
                  to advance the queue and reveal the next patient.
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
              <ClipboardCheck className="size-5" />
            </div>
            <p className="text-base font-bold text-[#0F172A]">
              No Active Patient Right Now
            </p>
            <p className="max-w-md text-sm text-[#475569]">
              As soon as the Receptionist accepts an appointment or registers a
              walk-in patient for you, the first patient in line appears here
              automatically with their report and prescription workspace ready.
            </p>
          </div>
        )
      ) : completedList.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Clock className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Completed Consultations Yet
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Consultations you mark completed appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {completedList.map((appt) => {
            const scheduledDateObj = new Date(appt.scheduledAt);
            const formattedDateOnly = scheduledDateObj.toLocaleDateString(
              "en-IN",
              { dateStyle: "medium" }
            );
            const formattedTimeOnly = scheduledDateObj.toLocaleTimeString(
              "en-IN",
              { timeStyle: "short" }
            );
            const isWalkIn = appt.patient.email.endsWith(
              "@walkin.mediweb.local"
            );

            return (
              <article
                key={appt.id}
                className="glass-card space-y-4 p-5 lg:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/85 bg-[#E6F4F1]/85 px-3 py-0.5 font-mono text-xs font-bold tabular-nums text-[#003732]">
                      {appt.appointmentNumber}
                    </span>
                    <span className="rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3 py-0.5 text-xs font-bold text-[#003732]">
                      COMPLETED
                    </span>
                    {appt.prescriptionsCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/85 bg-[#E7F2FF]/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#00476E]">
                        <Pill className="size-3" />
                        {appt.prescriptionsCount} Rx
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/doctor/patients/${appt.patient.id}`}
                    className="glass-btn-secondary px-3.5 py-1.5 text-xs"
                  >
                    Patient History
                  </Link>
                </div>

                <div className="glass-inset overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-white/80 bg-white/40 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                        <th className="px-4 py-2">Patient Name</th>
                        <th className="px-4 py-2">Phone Number</th>
                        <th className="px-4 py-2">Date &amp; Time</th>
                        <th className="px-4 py-2">Blood Group</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="px-4 py-3 align-top">
                          <div className="flex items-start gap-2">
                            <UserRound className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
                            <div>
                              <Link
                                href={`/doctor/patients/${appt.patient.id}`}
                                className="text-base font-bold text-[#0F172A] hover:text-[#00685F]"
                              >
                                {appt.patient.name}
                              </Link>
                              <p className="font-mono text-xs text-[#475569]">
                                {isWalkIn
                                  ? "Walk-In Patient"
                                  : appt.patient.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#003732] sm:text-base">
                            <Phone className="size-3.5 shrink-0 text-[#00685F]" />
                            {appt.patient.phone || "Not provided"}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="inline-flex items-start gap-1.5">
                            <Calendar className="mt-0.5 size-3.5 shrink-0 text-[#00685F]" />
                            <div>
                              <p className="font-mono text-sm font-bold text-[#0F172A] sm:text-base">
                                {formattedDateOnly}
                              </p>
                              <p className="font-mono text-xs font-semibold text-[#00685F]">
                                {formattedTimeOnly}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top font-mono text-sm font-bold text-[#0F172A] sm:text-base">
                          {appt.patient.bloodGroup || "—"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {appt.reason && (
                  <div className="glass-inset px-4 py-3 text-sm text-[#0F172A]">
                    <span className="font-bold text-[#475569]">
                      Reason for Visit:
                    </span>{" "}
                    <span className="font-semibold">{appt.reason}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
