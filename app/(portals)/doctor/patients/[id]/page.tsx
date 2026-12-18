import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  AlertTriangle,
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
import { getDoctorPatientHistory } from "@/lib/services/doctor-patients";
import { formatWeightDisplay, hasAnyVitals } from "@/lib/vitals";

async function DoctorPatientHistoryContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  const user = await requireRole("DOCTOR");
  if (!user.doctorProfileId || !user.hospitalId) notFound();

  const { id } = await paramsPromise;
  const history = await getDoctorPatientHistory({
    doctorProfileId: user.doctorProfileId,
    doctorUserId: user.id,
    hospitalId: user.hospitalId,
    patientId: id,
  });

  if (!history) notFound();

  const { patient, appointments, reports, prescriptions } = history;
  const hasAllergyAlert =
    Boolean(patient.profile?.allergies) &&
    patient.profile!.allergies!.toLowerCase() !== "none reported" &&
    patient.profile!.allergies!.toLowerCase() !== "none";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/doctor/patients"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-copy-muted hover:text-brand"
        >
          <ArrowLeft className="size-3.5" />
          Back to My Patients
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <AutoRefreshSync intervalMs={10000} />
          <Link
            href="/doctor"
            className="glass-btn-primary px-4 py-2 text-xs"
          >
            Back to Appointments
          </Link>
        </div>
      </div>

      {/* Patient Profile Summary */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-copy-primary">
              <UserRound className="size-5 text-brand" />
              {patient.name}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {patient.profile?.bloodGroup && (
                <span className="rounded-xl border border-brand/30 bg-accent-dim px-3 py-1 font-mono text-xs font-semibold text-brand">
                  Blood Group: {patient.profile.bloodGroup}
                </span>
              )}
              {hasAllergyAlert && (
                <span className="inline-flex items-center gap-1 rounded-xl border border-state-warning/40 bg-state-warning/10 px-3 py-1 text-xs font-medium text-state-warning">
                  <AlertTriangle className="size-3.5" />
                  Allergies: {patient.profile?.allergies}
                </span>
              )}
            </div>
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
            <p className="text-copy-muted">Gender &amp; Allergies</p>
            <p className="mt-1 text-copy-primary">
              {patient.profile?.gender ?? "Not specified"}
            </p>
            <p className="mt-0.5 text-copy-secondary">
              Allergies: {patient.profile?.allergies ?? "None recorded"}
            </p>
          </div>
          <div className="rounded-xl border border-surface-border bg-elevated p-3.5">
            <p className="text-copy-muted">Emergency Contact &amp; Address</p>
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

      {/* Visit & Appointment Timeline */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Calendar className="size-4 text-brand" />
            Hospital Visit History ({appointments.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 px-6">
          {appointments.length === 0 ? (
            <p className="text-xs text-copy-muted">No visits recorded.</p>
          ) : (
            appointments.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-brand">
                      {a.appointmentNumber}
                    </span>
                    <span className="rounded-md border border-surface-border bg-surface px-2 py-0.5 font-mono text-[10px] text-copy-secondary">
                      {a.status}
                    </span>
                    <span className="rounded-md border border-brand/25 bg-accent-dim px-2 py-0.5 font-mono text-[10px] font-semibold text-brand">
                      {a.isWalkIn ? "Walk-In" : "App"}
                    </span>
                    <span className="text-copy-muted">
                      {a.type === "DOCTOR"
                        ? a.doctorName ?? "Doctor Consultation"
                        : a.bedLabel ?? "Bed Admission"}
                    </span>
                  </div>
                  {a.reason && (
                    <p className="mt-1 text-copy-secondary">
                      Reason: {a.reason}
                    </p>
                  )}
                  {a.notes && (
                    <p className="mt-0.5 text-copy-muted">Notes: {a.notes}</p>
                  )}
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

      {/* Medical Reports & Previous Prescriptions */}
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
              <p className="text-xs text-copy-muted">
                No medical reports uploaded for this patient yet.
              </p>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-copy-primary">{r.title}</p>
                    <p className="text-[11px] text-copy-muted">
                      {r.reportType} · Uploaded by {r.uploadedByName} ·{" "}
                      {new Date(r.recordedAt).toLocaleDateString("en-IN")}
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
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand/40 bg-accent-dim px-2.5 py-1 font-medium text-brand hover:bg-brand/20"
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
              Prescriptions &amp; Medicines ({prescriptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-6">
            {prescriptions.length === 0 ? (
              <p className="text-xs text-copy-muted">
                No prescriptions recorded for this patient yet.
              </p>
            ) : (
              prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="space-y-2 rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-copy-primary">
                        {rx.diagnosis}
                      </p>
                      <p className="text-[11px] text-copy-muted">
                        By {rx.prescribedByName} ·{" "}
                        {new Date(rx.createdAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    {rx.fileUrl && (
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-brand/40 bg-accent-dim px-2.5 py-1 font-medium text-brand hover:bg-brand/20"
                      >
                        Scan
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {rx.items.length > 0 && (
                    <div className="space-y-1 border-t border-surface-border pt-2">
                      {rx.items.map((item) => (
                        <div
                          key={item.id}
                          className="text-[11px] text-copy-secondary"
                        >
                          <strong className="text-copy-primary">
                            {item.medicineName}
                          </strong>{" "}
                          ({item.dosage} · {item.frequency} · {item.duration} ·
                          Qty {item.quantity})
                        </div>
                      ))}
                    </div>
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

export default function DoctorPatientHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorPatientHistoryContent paramsPromise={params} />
    </React.Suspense>
  );
}
