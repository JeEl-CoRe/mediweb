"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Loader2,
  Send,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { DoctorPatientSummary } from "@/lib/services/doctor-patients";
import type { DoctorMedicalReportRecord } from "@/lib/services/doctor-reports";
import { DOCTOR_REPORT_TYPES } from "@/lib/validators/doctor";

interface ReportsWorkspaceProps {
  initialPatients: DoctorPatientSummary[];
  initialReports: DoctorMedicalReportRecord[];
  defaultPatientId?: string;
}

const ACCEPTED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BYTES = 10 * 1024 * 1024;

export function ReportsWorkspace({
  initialPatients,
  initialReports,
  defaultPatientId,
}: ReportsWorkspaceProps): React.JSX.Element {
  const router = useRouter();
  const [reports, setReports] =
    React.useState<DoctorMedicalReportRecord[]>(initialReports);

  const initialMatchedPatient =
    defaultPatientId && initialPatients.some((p) => p.id === defaultPatientId)
      ? defaultPatientId
      : initialPatients[0]?.id ?? "";

  const [patientId, setPatientId] = React.useState<string>(initialMatchedPatient);
  const [title, setTitle] = React.useState("");
  const [reportType, setReportType] = React.useState<string>(
    DOCTOR_REPORT_TYPES[0]
  );
  const [summary, setSummary] = React.useState("");
  const [recordedAt, setRecordedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const syncReports = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/doctor/reports", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      reports?: DoctorMedicalReportRecord[];
    };
    if (data.reports) setReports(data.reports);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncReports,
    intervalMs: 8000,
  });

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!ACCEPTED_MIMES.has(selected.type)) {
      setError("Attachment must be a valid PDF, JPEG, PNG, or WebP file.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("Attachment must be 10 MB or smaller.");
      return;
    }
    setError(null);
    setFile(selected);
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!patientId) {
      setError("Select an assigned patient.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        patientId,
        title,
        reportType,
        summary,
        recordedAt,
      };

      let res: Response;
      if (file) {
        const formData = new FormData();
        formData.set("payload", JSON.stringify(payload));
        formData.set("file", file);
        res = await fetch("/api/doctor/reports", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/doctor/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = (await res.json()) as {
        report?: DoctorMedicalReportRecord;
        error?: string;
      };

      if (!res.ok || !data.report) {
        setError(data.error ?? "Unable to publish medical report.");
        return;
      }

      setReports((prev) => [data.report!, ...prev]);
      setTitle("");
      setSummary("");
      setFile(null);
      setSuccessMsg(
        `Medical report published for ${data.report.patientName} — now visible live in their Patient Medical Reports section.`
      );
      router.refresh();
    } catch {
      setError("Network error while publishing medical report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-state-success/40 bg-state-success/10 px-4 py-3 text-xs text-state-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Write New Doctor Medical Report */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <FileText className="size-4 text-brand" />
            Write Patient Medical Report
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Write a consultation summary, clinical assessment, or discharge
            report directly for your patient. It publishes immediately to their
            Patient Portal&apos;s Medical Reports section.
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6">
          {initialPatients.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              No patients are assigned to your practice yet. Once a patient
              books an appointment with you, you can write reports here.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="rep-patient"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Assigned Patient
                  </label>
                  <select
                    id="rep-patient"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-surface-border bg-elevated px-3 text-sm text-copy-primary outline-none focus:border-brand"
                  >
                    {initialPatients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rep-type"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Report Category
                  </label>
                  <select
                    id="rep-type"
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="h-10 w-full rounded-xl border border-surface-border bg-elevated px-3 text-sm text-copy-primary outline-none focus:border-brand"
                  >
                    {DOCTOR_REPORT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rep-date"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Report Date
                  </label>
                  <Input
                    id="rep-date"
                    type="date"
                    required
                    value={recordedAt}
                    onChange={(e) => setRecordedAt(e.target.value)}
                    className="h-10 rounded-xl border-surface-border bg-elevated font-mono text-sm text-copy-primary"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="rep-title"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Report Title
                </label>
                <Input
                  id="rep-title"
                  required
                  placeholder="e.g. Cardiology Consultation & Blood Pressure Evaluation"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="rep-summary"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Clinical Findings, Diagnosis &amp; Recommendations
                </label>
                <Textarea
                  id="rep-summary"
                  required
                  rows={5}
                  placeholder="Write detailed examination findings, vitals, clinical impressions, and care recommendations for the patient..."
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="rounded-xl border-surface-border bg-elevated text-sm leading-relaxed text-copy-primary"
                />
              </div>

              {/* Optional Attachment */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-copy-secondary">
                  Optional Supporting Document (PDF, JPEG, PNG, or WebP · Max 10
                  MB)
                </span>
                {file ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-brand/40 bg-elevated px-4 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-copy-primary">
                        {file.name}
                      </p>
                      <p className="font-mono text-[11px] text-copy-muted">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFile(null)}
                      className="h-8 rounded-lg text-copy-muted hover:text-state-error"
                    >
                      <X className="size-3.5" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-subtle-border bg-elevated/50 px-4 py-3 text-xs text-copy-muted transition-colors hover:border-brand/50 hover:text-copy-primary">
                    <FileUp className="size-4 text-brand" />
                    <span>Attach optional PDF or image (not required)</span>
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-10 rounded-xl bg-brand px-5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Publishing Report...
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      Publish Report to Patient
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Reports Written by This Doctor */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-copy-primary">
                Reports Written by You ({reports.length})
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs text-copy-muted">
                Every report below is visible immediately in the patient&apos;s
                Medical Reports portal.
              </CardDescription>
            </div>
            <LiveSyncBadge
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={syncNow}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3 px-6">
          {reports.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              You have not written any medical reports yet.
            </p>
          ) : (
            reports.map((report) => (
              <div
                key={report.id}
                className="space-y-2.5 rounded-2xl border border-surface-border bg-elevated/70 p-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-copy-primary">
                        {report.title}
                      </span>
                      <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] font-semibold text-brand">
                        {report.reportType}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-copy-muted">
                      <span>
                        Patient:{" "}
                        <Link
                          href={`/doctor/patients/${report.patientId}`}
                          className="font-medium text-copy-secondary hover:text-brand"
                        >
                          {report.patientName}
                        </Link>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Calendar className="size-3 text-brand" />
                        {new Date(report.recordedAt).toLocaleDateString(
                          "en-IN",
                          { dateStyle: "medium" }
                        )}
                      </span>
                    </p>
                  </div>

                  {report.fileUrl && (
                    <a
                      href={report.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand hover:bg-brand/20"
                    >
                      Attachment
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>

                <p className="whitespace-pre-line rounded-xl border border-surface-border bg-surface px-3.5 py-3 leading-relaxed text-copy-secondary">
                  {report.summary}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
