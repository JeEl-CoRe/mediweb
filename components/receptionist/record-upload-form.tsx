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

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-copy-primary">
                Upload Patient Document
              </CardTitle>
              <CardDescription className="mt-1 text-xs text-copy-muted">
                Files are magic-byte verified and stored privately (Vercel Blob
                or RBAC-guarded local storage) so only the owning patient and
                authorized hospital staff can access them.
              </CardDescription>
            </div>
            <LiveSyncBadge
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={syncNow}
              label="Live Roster"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-4 px-6">
          {/* Switcher */}
          <div className="grid max-w-md grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRecordKind("MEDICAL_REPORT")}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                recordKind === "MEDICAL_REPORT"
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-elevated text-copy-secondary"
              }`}
            >
              <FileText className="size-3.5" />
              Medical Report
            </button>
            <button
              type="button"
              onClick={() => setRecordKind("PRESCRIPTION")}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                recordKind === "PRESCRIPTION"
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-elevated text-copy-secondary"
              }`}
            >
              <Pill className="size-3.5" />
              Scanned Prescription
            </button>
          </div>

          {patients.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              No patients are registered with your hospital yet. Patients appear
              here once they book an appointment.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="rec-patient"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Hospital Patient
                  </label>
                  <select
                    id="rec-patient"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-surface-border bg-elevated px-3 text-sm text-copy-primary outline-none focus:border-brand"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email})
                      </option>
                    ))}
                  </select>
                </div>

                {recordKind === "MEDICAL_REPORT" ? (
                  <div className="space-y-1">
                    <label
                      htmlFor="rec-type"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Report Type
                    </label>
                    <Input
                      id="rec-type"
                      required
                      placeholder="e.g. Lab Report, X-Ray, ECG, MRI"
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label
                      htmlFor="rec-diag"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Diagnosis / Prescription Title
                    </label>
                    <Input
                      id="rec-diag"
                      required
                      placeholder="e.g. Post-OP Medication Sheet"
                      value={diagnosis}
                      onChange={(e) => setDiagnosis(e.target.value)}
                      className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                    />
                  </div>
                )}
              </div>

              {recordKind === "MEDICAL_REPORT" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="rec-title"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Report Title
                    </label>
                    <Input
                      id="rec-title"
                      required
                      placeholder="e.g. Complete Blood Count (CBC)"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="rec-date"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Report Date
                    </label>
                    <Input
                      id="rec-date"
                      type="date"
                      value={recordedAt}
                      onChange={(e) => setRecordedAt(e.target.value)}
                      className="h-10 rounded-xl border-surface-border bg-elevated font-mono text-sm text-copy-primary"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label
                      htmlFor="rec-summary"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Summary / Remarks (optional)
                    </label>
                    <Textarea
                      id="rec-summary"
                      rows={2}
                      placeholder="Key findings or technician remarks..."
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      className="rounded-xl border-surface-border bg-elevated text-xs text-copy-primary"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label
                    htmlFor="rec-notes"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Prescription Notes (optional)
                  </label>
                  <Textarea
                    id="rec-notes"
                    rows={2}
                    placeholder="Additional front-desk instructions..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-xl border-surface-border bg-elevated text-xs text-copy-primary"
                  />
                </div>
              )}

              {/* File Picker */}
              {file ? (
                <div className="flex items-center justify-between rounded-xl border border-brand/40 bg-elevated px-4 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-copy-primary">
                      {file.name}
                    </p>
                    <p className="font-mono text-[11px] text-copy-muted">
                      {file.type} · {(file.size / 1024).toFixed(1)} KB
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
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-subtle-border bg-elevated/60 px-6 py-6 text-center transition-colors hover:border-brand/60 hover:bg-elevated">
                  <FileUp className="size-5 text-brand" />
                  <span className="text-xs font-medium text-copy-primary">
                    Click to attach PDF, JPEG, PNG, or WebP (max 10 MB)
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>
              )}

              <Button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-brand px-5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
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
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Recent Uploads */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="text-base font-semibold text-copy-primary">
            Recent Hospital Uploads ({recent.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 px-6">
          {recent.length === 0 ? (
            <p className="text-xs text-copy-muted">No files uploaded yet.</p>
          ) : (
            recent.map((item) => (
              <div
                key={`${item.kind}-${item.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-elevated px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                      {item.kind === "MEDICAL_REPORT"
                        ? "REPORT"
                        : "PRESCRIPTION"}
                    </span>
                    <span className="font-semibold text-copy-primary">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-0.5 text-copy-muted">
                    Patient: <strong className="text-copy-secondary">{item.patientName}</strong>{" "}
                    · {item.subtitle} · Uploaded by {item.uploadedByName}
                  </p>
                </div>

                {item.fileUrl && (
                  <a
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-surface-border bg-surface px-3 font-medium text-brand hover:border-brand/50"
                  >
                    Open File
                    <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
