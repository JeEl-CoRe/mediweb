"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Pill,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import { ActiveConsultationWorkspace } from "@/components/doctor/active-consultation-workspace";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import { formatWeightDisplay, hasAnyVitals } from "@/lib/vitals";
import type {
  DoctorAppointmentItem,
  DoctorQueueSummary,
} from "@/lib/services/doctor-appointments";

interface ConsultationQueueProps {
  initialAppointments: DoctorAppointmentItem[];
  initialSummary: DoctorQueueSummary;
  todayIsoDate: string;
}

type StatusTab = "CURRENT" | "COMPLETED";

export function ConsultationQueue({
  initialAppointments,
  initialSummary,
  todayIsoDate,
}: ConsultationQueueProps): React.JSX.Element {
  const router = useRouter();
  const [appointments, setAppointments] =
    React.useState<DoctorAppointmentItem[]>(initialAppointments);
  const [summary, setSummary] =
    React.useState<DoctorQueueSummary>(initialSummary);
  const [tab, setTab] = React.useState<StatusTab>("CURRENT");
  const [completedQuery, setCompletedQuery] = React.useState("");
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
  const filteredCompleted = completedList.filter((appt) => {
    const q = completedQuery.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      appt.appointmentNumber,
      appt.patient.name,
      appt.patient.phone ?? "",
      appt.patient.email,
      appt.reason ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  async function handleConsultationCompleted(message: string): Promise<void> {
    setFeedback(message);
    await syncQueue();
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Cardless Floating Tabs Header with Bottom Divider Line */}
      <div className="space-y-4">
        {tab === "COMPLETED" && (
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
            <input
              type="search"
              placeholder="Search completed patient name, phone, token, or reason..."
              value={completedQuery}
              onChange={(e) => setCompletedQuery(e.target.value)}
              className="h-12 w-full rounded-full border border-white/95 bg-white/85 pr-10 pl-12 text-sm font-medium text-[#0F172A] shadow-md shadow-[#00685F]/8 backdrop-blur-xl placeholder:text-[#64748B] transition-all focus:border-[#00685F]/60 focus:bg-white focus:ring-2 focus:ring-[#00685F]/20 focus:outline-none sm:h-[52px] sm:text-base"
            />
            {completedQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setCompletedQuery("")}
                className="absolute right-3.5 z-10 flex size-6 items-center justify-center rounded-full bg-slate-200/80 text-[#475569] transition-colors hover:bg-slate-300/80 hover:text-[#0F172A]"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="border-b border-slate-300/50">
          <div className="flex items-end justify-between gap-4">
            <div
              role="tablist"
              aria-label="Consultation views"
              className="no-scrollbar flex items-center gap-7 overflow-x-auto pt-1 sm:gap-10"
            >
              {(
                [
                  {
                    id: "CURRENT",
                    label: "Current Patient",
                    count: currentPatient ? 1 : 0,
                    icon: Stethoscope,
                  },
                  {
                    id: "COMPLETED",
                    label: "Completed",
                    count: completedList.length,
                    icon: ClipboardCheck,
                  },
                ] as const
              ).map((tabItem) => {
                const Icon = tabItem.icon;
                const isActive = tab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setTab(tabItem.id)}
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

            {summary.waitingAfterCurrentCount > 0 && (
              <span className="mb-3 hidden shrink-0 items-center gap-1.5 rounded-full border border-[#00685F]/25 bg-[#E6F4F1]/85 px-3 py-1 font-mono text-xs font-bold text-[#003732] sm:inline-flex">
                <Lock className="size-3 text-[#00685F]" />
                {summary.waitingAfterCurrentCount} waiting outside
              </span>
            )}
          </div>
        </div>
      </div>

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
      ) : filteredCompleted.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Clock className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            {completedQuery.trim()
              ? "No Matching Completed Consultations"
              : "No Completed Consultations Yet"}
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            {completedQuery.trim()
              ? "Try clearing or adjusting your search query."
              : "Consultations you mark completed appear here automatically."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-300/50">
          {filteredCompleted.map((appt) => {
            const scheduledDateObj = new Date(appt.scheduledAt);
            const formattedDateOnly = scheduledDateObj.toLocaleDateString(
              "en-IN",
              { dateStyle: "medium" }
            );
            const formattedTimeOnly = scheduledDateObj.toLocaleTimeString(
              "en-IN",
              { timeStyle: "short" }
            );
            const isWalkInEmail = appt.patient.email.endsWith(
              "@walkin.mediweb.local"
            );
            const isWalkIn =
              appt.appointmentNumber.startsWith("WLK-") || isWalkInEmail;
            const initial =
              appt.patient.name.trim().charAt(0).toUpperCase() || "P";

            return (
              <article
                key={appt.id}
                className="space-y-3 py-5 first:pt-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#ECC754] font-sans text-lg font-extrabold text-white shadow-sm">
                      {initial}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full border border-slate-300/90 bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#334155] uppercase">
                          ({appt.appointmentNumber})
                        </span>
                        {(appt.patient.gender || appt.patient.age !== null) && (
                          <span className="rounded-full border border-slate-300/90 bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#334155] uppercase">
                            {[
                              appt.patient.gender,
                              appt.patient.age !== null
                                ? `(${appt.patient.age}Y)`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                        <span className="rounded-full border border-[#1E7A56]/35 bg-[#E8F8F0]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#135D41] uppercase">
                          Completed
                        </span>
                        <span className="rounded-full border border-slate-300/90 bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-[#334155] uppercase">
                          {isWalkIn ? "Walk-In" : "App"}
                        </span>
                        {appt.prescriptionsCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#C7DAFA] bg-[#DFE9FC] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8]">
                            <Pill className="size-3" />
                            {appt.prescriptionsCount} Rx
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/doctor/patients/${appt.patient.id}`}
                        className="block truncate font-sans text-xl font-extrabold tracking-tight text-[#1E293B] uppercase transition-colors hover:text-[#00685F]"
                      >
                        {appt.patient.name}
                      </Link>
                    </div>
                  </div>

                  <Link
                    href={`/doctor/patients/${appt.patient.id}`}
                    className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#C7DAFA] bg-[#DFE9FC] px-3.5 py-1.5 text-xs font-bold text-[#1D4ED8] transition-colors hover:bg-[#D0E0FC]"
                  >
                    Patient History
                  </Link>
                </div>

                {/* Soft Mint-Green Vital Signs & Patient Info Strip */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#A7DFC6] bg-[#E8F8F0]/90 px-4 py-2.5">
                  {hasAnyVitals(appt.vitals) ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-[#1E293B] uppercase">
                        <Activity className="size-3.5 text-[#1E7A56]" />
                        VITAL SIGNS:
                      </span>
                      {appt.vitals.bp && (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#475569] uppercase">
                            BP
                          </span>
                          <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                            {appt.vitals.bp} MMHG
                          </span>
                        </div>
                      )}
                      {appt.vitals.pulse !== null && (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#475569] uppercase">
                            PULSE
                          </span>
                          <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                            {appt.vitals.pulse} BPM
                          </span>
                        </div>
                      )}
                      {appt.vitals.weightKg !== null && (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#475569] uppercase">
                            WEIGHT
                          </span>
                          <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                            {formatWeightDisplay(appt.vitals.weightKg)}
                          </span>
                        </div>
                      )}
                      {appt.vitals.sugar !== null && (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-[#475569] uppercase">
                            SUGAR
                          </span>
                          <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                            {appt.vitals.sugar} mg/dL
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-[11px] font-extrabold tracking-wider text-[#1E293B] uppercase">
                      PATIENT INFO:
                    </span>
                  )}
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#475569] uppercase">
                      PHONE
                    </span>
                    <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                      {appt.patient.phone || "Not provided"}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#475569] uppercase">
                      DATE
                    </span>
                    <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2 py-0.5 font-mono text-xs font-bold text-[#135D41]">
                      {formattedDateOnly} · {formattedTimeOnly}
                    </span>
                  </div>
                </div>

                {/* Soft Blush-Pink Reason Strip */}
                {appt.reason && (
                  <div className="flex flex-wrap items-baseline gap-2 rounded-xl border border-[#F3B8C8] bg-[#FCEBF0]/90 px-4 py-2.5">
                    <span className="text-[11px] font-extrabold tracking-wider text-[#334155] uppercase">
                      COMPLAINTS / REASON FOR VISIT:
                    </span>
                    <span className="text-sm font-bold text-[#1E293B]">
                      {appt.reason}
                    </span>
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
