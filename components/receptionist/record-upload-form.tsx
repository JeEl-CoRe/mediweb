"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Loader2,
  Pill,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { HospitalPatientSummary } from "@/lib/services/receptionist-patients";
import type { RecentHospitalRecord } from "@/lib/services/receptionist-records";

interface RecordUploadFormProps {
  patients: HospitalPatientSummary[];
  initialRecent: RecentHospitalRecord[];
}

const ACCEPTED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BYTES = 10 * 1024 * 1024;

export function RecordUploadForm({
  patients: initialPatients,
  initialRecent,
}: RecordUploadFormProps): React.JSX.Element {
  const router = useRouter();
  const [patients, setPatients] =
    React.useState<HospitalPatientSummary[]>(initialPatients);
  const [recordKind, setRecordKind] = React.useState<
    "MEDICAL_REPORT" | "PRESCRIPTION"
  >("MEDICAL_REPORT");
  const [patientId, setPatientId] = React.useState<string>(
    initialPatients[0]?.id ?? ""
  );

  const syncPatients = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/receptionist/patients", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { patients?: HospitalPatientSummary[] };
    if (data.patients) {
      setPatients(data.patients);
      setPatientId((cur) => cur || data.patients![0]?.id || "");
    }
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncPatients,
    intervalMs: 10000,
  });
  const [title, setTitle] = React.useState("");
  const [reportType, setReportType] = React.useState("Lab Report");
  const [summary, setSummary] = React.useState("");
  const [recordedAt, setRecordedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [diagnosis, setDiagnosis] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [recent, setRecent] =
    React.useState<RecentHospitalRecord[]>(initialRecent);

  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0];
    if (!selected) return;

    if (!ACCEPTED_MIMES.has(selected.type)) {
      setError("Upload a valid PDF, JPEG, PNG, or WebP document.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("File must be 10 MB or smaller.");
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
      setError("Select a hospital patient.");
      return;
    }
    if (!file) {
      setError("Select a PDF, JPEG, PNG, or WebP file to upload.");
      return;
    }

    setSubmitting(true);

    try {
      const payload =
        recordKind === "MEDICAL_REPORT"
          ? {
              recordKind,
              patientId,
              title,
              reportType,
              summary,
              recordedAt,
            }
          : {
              recordKind,
              patientId,
              diagnosis,
              notes,
            };

      const formData = new FormData();
      formData.set("payload", JSON.stringify(payload));
      formData.set("file", file);

      const res = await fetch("/api/receptionist/records", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        record?: RecentHospitalRecord;
        error?: string;
      };

      if (!res.ok || !data.record) {
        setError(data.error ?? "Unable to upload document.");
        return;
      }

      setRecent((prev) => [data.record!, ...prev]);
      setSuccessMsg(
        `Uploaded ${data.record.kind === "MEDICAL_REPORT" ? "Medical Report" : "Prescription"} for ${data.record.patientName}.`
      );
      setTitle("");
      setSummary("");
      setDiagnosis("");
      setNotes("");
      setFile(null);
      router.refresh();
    } catch {
      setError("Network error while uploading record.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">Upload Patient Records</h1>
          <p className="text-sm text-[#475569]">
            Upload scanned prescriptions and hospital reports directly to a
            patient&apos;s private record.
          </p>
        </div>
        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
          label="Live Roster"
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

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/85 px-4 py-3 text-xs font-bold text-[#003732]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="glass-card space-y-5 p-6 lg:p-8">
        {/* Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRecordKind("MEDICAL_REPORT")}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs ${
              recordKind === "MEDICAL_REPORT"
                ? "glass-pill-active"
                : "glass-pill-idle"
            }`}
          >
            <FileText className="size-3.5" />
            Medical Report
          </button>
          <button
            type="button"
            onClick={() => setRecordKind("PRESCRIPTION")}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs ${
              recordKind === "PRESCRIPTION"
                ? "glass-pill-active"
                : "glass-pill-idle"
            }`}
          >
            <Pill className="size-3.5" />
            Scanned Prescription
          </button>
        </div>

        {patients.length === 0 ? (
          <p className="glass-inset p-4 text-sm text-[#475569]">
            No patients are registered with your hospital yet. Patients appear
            here once they book an appointment.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Hospital Patient
                </span>
                <select
                  id="rec-patient"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="glass-input h-11 px-3.5 text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </label>

              {recordKind === "MEDICAL_REPORT" ? (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Report Type
                  </span>
                  <input
                    id="rec-type"
                    required
                    placeholder="e.g. Lab Report, X-Ray, ECG, MRI"
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="glass-input h-11 px-4 text-sm"
                  />
                </label>
              ) : (
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Diagnosis / Prescription Title
                  </span>
                  <input
                    id="rec-diag"
                    required
                    placeholder="e.g. Post-OP Medication Sheet"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="glass-input h-11 px-4 text-sm"
                  />
                </label>
              )}
            </div>

            {recordKind === "MEDICAL_REPORT" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Report Title
                  </span>
                  <input
                    id="rec-title"
                    required
                    placeholder="e.g. Complete Blood Count (CBC)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="glass-input h-11 px-4 text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Report Date
                  </span>
                  <input
                    id="rec-date"
                    type="date"
                    value={recordedAt}
                    onChange={(e) => setRecordedAt(e.target.value)}
                    className="glass-input h-11 px-4 font-mono text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Summary / Remarks (optional)
                  </span>
                  <textarea
                    id="rec-summary"
                    rows={2}
                    placeholder="Key findings or technician remarks..."
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className="glass-input px-4 py-3 text-sm"
                  />
                </label>
              </div>
            ) : (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Prescription Notes (optional)
                </span>
                <textarea
                  id="rec-notes"
                  rows={2}
                  placeholder="Additional front-desk instructions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="glass-input px-4 py-3 text-sm"
                />
              </label>
            )}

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
                  <span>Attach PDF, JPEG, PNG, or WebP (Max 10 MB)</span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFileSelect}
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
                    Uploading Securely...
                  </>
                ) : recordKind === "MEDICAL_REPORT" ? (
                  "Upload Medical Report"
                ) : (
                  "Upload Scanned Prescription"
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Recent Uploads */}
      <div className="glass-card space-y-4 p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">
          Recent Hospital Uploads ({recent.length})
        </h2>

        {recent.length === 0 ? (
          <p className="text-sm text-[#475569]">No files uploaded yet.</p>
        ) : (
          <div className="space-y-3">
            {recent.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="glass-inset flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E6F4F1] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#003732]">
                      {item.kind === "MEDICAL_REPORT"
                        ? "REPORT"
                        : "PRESCRIPTION"}
                    </span>
                    <span className="text-sm font-bold text-[#0F172A]">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1 text-[#475569]">
                    Patient:{" "}
                    <strong className="text-[#0F172A]">
                      {item.patientName}
                    </strong>{" "}
                    · {item.subtitle} · Uploaded by {item.uploadedByName}
                  </p>
                </div>

                {item.fileUrl && (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="glass-btn-secondary px-4 py-1.5 text-xs"
                  >
                    Open File
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
