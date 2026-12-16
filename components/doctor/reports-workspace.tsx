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
    <section className="space-y-7">
      <div className="space-y-1">
        <h1 className="editorial-heading">Medical Reports</h1>
        <p className="text-sm text-[#475569]">
          Write clinical consultation summaries and discharge evaluations synced
          directly to your patients.
        </p>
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

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/85 px-4 py-3 text-xs font-bold text-[#003732]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Write New Doctor Medical Report */}
      <div className="glass-card space-y-5 p-6 lg:p-8">
        <header className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]">
            <FileText className="size-5 text-[#00685F]" />
            Write Patient Medical Report
          </h2>
          <p className="text-sm text-[#475569]">
            Publishes immediately to the patient&apos;s Medical Reports section.
          </p>
        </header>

        {initialPatients.length === 0 ? (
          <p className="glass-inset p-4 text-sm text-[#475569]">
            No patients are assigned to your practice yet. Once a patient books
            an appointment with you, you can write reports here.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Assigned Patient
                </span>
                <select
                  id="rep-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="glass-input h-11 px-3.5 text-sm"
                >
                  {initialPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Report Category
                </span>
                <select
                  id="rep-type"
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="glass-input h-11 px-3.5 text-sm"
                >
                  {DOCTOR_REPORT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Report Date
                </span>
                <input
                  id="rep-date"
                  type="date"
                  required
                  value={recordedAt}
                  onChange={(e) => setRecordedAt(e.target.value)}
                  className="glass-input h-11 px-3.5 font-mono text-sm"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Report Title
              </span>
              <input
                id="rep-title"
                required
                placeholder="e.g. Cardiology Consultation & Blood Pressure Evaluation"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="glass-input h-11 px-4 text-sm"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Clinical Findings, Diagnosis &amp; Recommendations
              </span>
              <textarea
                id="rep-summary"
                required
                rows={4}
                placeholder="Write detailed examination findings, vitals, clinical impressions, and care recommendations..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="glass-input px-4 py-3 text-sm leading-relaxed"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {file ? (
                <div className="inline-flex items-center gap-3 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/80 px-4 py-2 text-xs">
                  <span className="max-w-[240px] truncate font-bold text-[#003732]">
                    {file.name} ({(file.size / 1024).toFixed(1)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="inline-flex items-center gap-1 font-bold text-[#881337] hover:underline"
                  >
                    <X className="size-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-dashed border-[#00685F]/40 bg-white/45 px-4 py-2.5 text-xs font-bold text-[#475569] backdrop-blur-md transition-colors hover:bg-white/75 hover:text-[#0F172A]">
                  <FileUp className="size-4 text-[#00685F]" />
                  <span>Attach Supporting PDF or Image (Max 10 MB)</span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="glass-btn-primary px-6 py-2.5 text-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Publishing Report...
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    Publish Report to Patient
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Reports Written by This Doctor */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="editorial-heading">
              Reports Written by You ({reports.length})
            </h2>
            <p className="text-sm text-[#475569]">
              Every report below is visible immediately in the patient&apos;s
              Medical Reports portal.
            </p>
          </div>
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
          />
        </div>

        {reports.length === 0 ? (
          <div className="glass-card p-8 text-center text-sm text-[#475569]">
            You have not written any medical reports yet.
          </div>
        ) : (
          <div className="space-y-4">
            {reports.map((report) => (
              <article
                key={report.id}
                className="glass-card space-y-3 p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#0F172A]">
                      {report.title}
                    </h3>
                    <span className="rounded-full border border-white/85 bg-[#E7F2FF]/80 px-3 py-0.5 text-xs font-bold text-[#00476E]">
                      {report.reportType}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#475569]">
                      <Calendar className="size-3.5 text-[#00685F]" />
                      Patient:{" "}
                      <Link
                        href={`/doctor/patients/${report.patientId}`}
                        className="font-sans font-bold text-[#0F172A] hover:text-[#00685F]"
                      >
                        {report.patientName}
                      </Link>{" "}
                      ·{" "}
                      {new Date(report.recordedAt).toLocaleDateString("en-IN", {
                        dateStyle: "medium",
                      })}
                    </span>
                    {report.fileUrl && (
                      <a
                        href={report.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="glass-btn-primary px-3.5 py-1.5 text-xs"
                      >
                        Attachment
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>

                <p className="glass-inset max-w-prose whitespace-pre-line p-4 text-sm leading-relaxed text-[#0F172A]">
                  {report.summary}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
