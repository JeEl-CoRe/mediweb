import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Phone,
  Pill,
  UserRound,
} from "lucide-react";
import { AutoRefreshSync } from "@/components/layout/live-sync-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { getHospitalPatientHistory } from "@/lib/services/receptionist-patients";
import { formatWeightDisplay, hasAnyVitals } from "@/lib/vitals";

async function PatientHistoryContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  if (!user.hospitalId) notFound();

  const { id } = await paramsPromise;
  const history = await getHospitalPatientHistory(user.hospitalId, id);
  if (!history) notFound();

  const { patient, appointments, reports, prescriptions } = history;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/receptionist/patients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-copy-muted hover:text-brand"
        >
          <ArrowLeft className="size-3.5" />
          Back to Hospital Patients
        </Link>
        <AutoRefreshSync intervalMs={10000} />
      </div>

      {/* Patient Profile Card */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-copy-primary">
              <UserRound className="size-5 text-brand" />
              {patient.name}
            </CardTitle>
            {patient.profile?.bloodGroup && (
              <span className="rounded-xl border border-brand/30 bg-accent-dim px-3 py-1 font-mono text-xs font-semibold text-brand">
                Blood Group: {patient.profile.bloodGroup}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 px-6 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-surface-border bg-elevated p-3.5">
            <p className="text-copy-muted">Contact</p>
            <p className="mt-1 font-mono text-copy-primary">{patient.email}</p>
            {patient.phone && (
              <p className="mt-0.5 flex items-center gap-1 font-mono text-copy-secondary">
                <Phone className="size-3" />
                {patient.phone}
              </p>
            )}
          </div>
          <div className="rounded-xl border border-surface-border bg-elevated p-3.5">
            <p className="text-copy-muted">Allergies &amp; Gender</p>
            <p className="mt-1 text-copy-primary">
              {patient.profile?.allergies ?? "None recorded"}
            </p>
            <p className="mt-0.5 text-copy-secondary">
              {patient.profile?.gender ?? "Not specified"}
            </p>
          </div>
          <div className="rounded-xl border border-surface-border bg-elevated p-3.5">
            <p className="text-copy-muted">Emergency Contact</p>
            <p className="mt-1 font-mono text-copy-primary">
              {patient.profile?.emergencyContact ?? "Not specified"}
            </p>
            <p className="mt-0.5 text-copy-secondary">
              {patient.profile?.address ?? "—"}
            </p>
          </div>
          {hasAnyVitals(patient.profile?.vitals) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#A7DFC6] bg-[#E8F8F0]/90 px-4 py-2.5 sm:col-span-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#1E293B] uppercase">
                <Activity className="size-3.5 text-[#1E7A56]" />
                LATEST VITAL SIGNS:
              </span>
              <span className="font-mono font-bold text-[#135D41]">
                BP {patient.profile!.vitals.bp ?? "—"}
                {patient.profile!.vitals.bp ? " mmHg" : ""}
              </span>
              <span className="font-mono font-bold text-[#135D41]">
                Pulse{" "}
                {patient.profile!.vitals.pulse !== null
                  ? `${patient.profile!.vitals.pulse} BPM`
                  : "—"}
              </span>
              <span className="font-mono font-bold text-[#135D41]">
                Weight {formatWeightDisplay(patient.profile!.vitals.weightKg)}
              </span>
              <span className="font-mono font-bold text-[#135D41]">
                Sugar{" "}
                {patient.profile!.vitals.sugar !== null
                  ? `${patient.profile!.vitals.sugar} mg/dL`
                  : "—"}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appointments History */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Calendar className="size-4 text-brand" />
            Appointments ({appointments.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 px-6">
          {appointments.length === 0 ? (
            <p className="text-xs text-copy-muted">No appointments recorded.</p>
          ) : (
            appointments.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-brand">
                      {a.appointmentNumber}
                    </span>
                    <span className="rounded-md border border-surface-border bg-surface px-2 py-0.5 font-mono text-[10px] text-copy-secondary">
                      {a.status}
                    </span>
                    <span className="rounded-md border border-brand/25 bg-accent-dim px-2 py-0.5 font-mono text-[10px] font-semibold text-brand">
                      {a.isWalkIn ? "Walk-In" : "App"}
                    </span>
                    <span className="text-copy-muted">{a.type}</span>
                  </div>
                  <p className="text-copy-secondary">
                    {a.doctorName
                      ? `Doctor: ${a.doctorName}`
                      : a.bedLabel
                        ? `Bed: ${a.bedLabel}`
                        : "Visit"}
                    {a.reason ? ` · ${a.reason}` : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-copy-muted">
                  {new Date(a.scheduledAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Medical Reports & Prescriptions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
          <CardHeader className="px-6 pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
              <FileText className="size-4 text-brand" />
              Medical Reports ({reports.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 px-6">
            {reports.length === 0 ? (
              <p className="text-xs text-copy-muted">No reports uploaded.</p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-surface-border bg-elevated p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-copy-primary">{r.title}</p>
                    <p className="text-copy-muted">
                      {r.reportType} · Uploaded by {r.uploadedByName}
                    </p>
                    {hasAnyVitals(r.vitals) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-[#A7DFC6] bg-[#E8F8F0]/80 px-2.5 py-1 font-mono text-[11px] font-bold text-[#135D41]">
                        {r.vitals.bp && <span>BP {r.vitals.bp}</span>}
                        {r.vitals.weightKg !== null && (
                          <span>Wt {formatWeightDisplay(r.vitals.weightKg)}</span>
                        )}
                        {r.vitals.pulse !== null && (
                          <span>Pulse {r.vitals.pulse}</span>
                        )}
                        {r.vitals.sugar !== null && (
                          <span>Sugar {r.vitals.sugar}</span>
                        )}
                      </div>
                    )}
                    {r.summary && (
                      <p className="mt-1 text-copy-secondary">{r.summary}</p>
                    )}
                  </div>
                  {r.fileUrl && (
                    <a
                      href={r.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-medium text-brand hover:border-brand/50"
                    >
                      Open
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
          <CardHeader className="px-6 pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
              <Pill className="size-4 text-brand" />
              Prescriptions ({prescriptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 px-6">
            {prescriptions.length === 0 ? (
              <p className="text-xs text-copy-muted">
                No prescriptions recorded.
              </p>
            ) : (
              prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-surface-border bg-elevated p-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-copy-primary">
                      {rx.diagnosis}
                    </p>
                    <p className="text-copy-muted">
                      By {rx.prescribedByName} · {rx.itemsCount} medicine(s) ·{" "}
                      {rx.status.replace("_", " ")}
                    </p>
                    {rx.notes && (
                      <p className="mt-1 text-copy-secondary">{rx.notes}</p>
                    )}
                  </div>
                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-surface-border bg-surface px-2.5 py-1 text-[11px] font-medium text-brand hover:border-brand/50"
                    >
                      Scan
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ReceptionistPatientHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PatientHistoryContent paramsPromise={params} />
    </React.Suspense>
  );
}
