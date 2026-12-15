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
  Stethoscope,
  UserRound,
  Users,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  ACCEPTED: "border-state-success/40 bg-state-success/10 text-state-success",
  PENDING: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  COMPLETED: "border-brand/40 bg-accent-dim text-brand",
  REJECTED: "border-state-error/40 bg-state-error/10 text-state-error",
  CANCELLED: "border-surface-border bg-elevated text-copy-muted",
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
    <div className="space-y-6">
      {/* Live KPI Cards */}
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

      {/* Practice Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Stethoscope className="size-4 text-brand" />
            Consultation Queue — {doctorName}
          </h2>
          <p className="text-xs text-copy-muted">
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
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

      {/* Appointment List */}
      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <ClipboardCheck className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Appointments in This View
            </p>
            <p className="text-xs text-copy-muted">
              Receptionist-accepted appointments for your practice appear here
              automatically via Live Auto-Sync.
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
            const hasAllergyAlert =
              Boolean(appt.patient.allergies) &&
              appt.patient.allergies!.toLowerCase() !== "none reported" &&
              appt.patient.allergies!.toLowerCase() !== "none";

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
                        {appt.patient.bloodGroup && (
                          <span className="rounded-lg border border-surface-border bg-elevated px-2 py-0.5 font-mono text-[11px] text-copy-secondary">
                            Blood: {appt.patient.bloodGroup}
                          </span>
                        )}
                        {appt.prescriptionsCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[11px] text-brand">
                            <Pill className="size-3" />
                            {appt.prescriptionsCount} Rx
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                        <Link
                          href={`/doctor/patients/${appt.patient.id}`}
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

                      {hasAllergyAlert && (
                        <p className="inline-flex items-center gap-1.5 rounded-lg border border-state-warning/40 bg-state-warning/10 px-2.5 py-0.5 text-[11px] text-state-warning">
                          <AlertTriangle className="size-3 shrink-0" />
                          Allergies: {appt.patient.allergies}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-copy-muted">
                        <span className="flex items-center gap-1">
                          <Calendar className="size-3.5 text-brand" />
                          {formattedDate}
                        </span>
                        {appt.reason && <span>Reason: {appt.reason}</span>}
                        {appt.notes && (
                          <span className="text-copy-secondary">
                            Notes: {appt.notes}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        href={`/doctor/patients/${appt.patient.id}`}
                        className="inline-flex h-8 items-center rounded-xl border border-surface-border bg-elevated px-3 text-xs font-medium text-copy-secondary hover:border-brand/40 hover:text-brand"
                      >
                        Patient History
                      </Link>
                      <Link
                        href={`/doctor/reports?patientId=${appt.patient.id}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3 text-xs font-medium text-copy-secondary hover:border-brand/40 hover:text-brand"
                      >
                        <FileText className="size-3.5 text-brand" />
                        Write Report
                      </Link>
                      <Link
                        href={`/doctor/prescriptions?patientId=${appt.patient.id}&appointmentId=${appt.id}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand hover:bg-brand/20"
                      >
                        <Pill className="size-3.5" />
                        Write Rx
                      </Link>
                    </div>
                  </div>

                  {appt.status === "ACCEPTED" && (
                    <div className="flex flex-col gap-2 border-t border-surface-border pt-3 sm:flex-row sm:items-center">
                      <Input
                        placeholder="Optional consultation summary / follow-up notes..."
                        value={notesById[appt.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [appt.id]: e.target.value,
                          }))
                        }
                        className="h-9 flex-1 rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleComplete(appt.id)}
                        className="h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ClipboardCheck className="size-3.5" />
                        )}
                        Mark Completed
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
