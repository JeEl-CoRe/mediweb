"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Loader2,
  Pill,
  Plus,
  Send,
  Trash2,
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
import type { DoctorAppointmentItem } from "@/lib/services/doctor-appointments";
import type { DoctorPatientSummary } from "@/lib/services/doctor-patients";
import type { DoctorPrescriptionRecord } from "@/lib/services/doctor-prescriptions";

interface PrescriptionWorkspaceProps {
  initialPatients: DoctorPatientSummary[];
  initialAppointments: DoctorAppointmentItem[];
  initialPrescriptions: DoctorPrescriptionRecord[];
  defaultPatientId?: string;
  defaultAppointmentId?: string;
}

interface MedicineDraft {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  instructions: string;
}

const EMPTY_MEDICINE: MedicineDraft = {
  medicineName: "",
  dosage: "",
  frequency: "Twice daily",
  duration: "5 days",
  quantity: "10",
  instructions: "After meals",
};

const ACCEPTED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BYTES = 10 * 1024 * 1024;

const DISPENSE_BADGE: Record<DoctorPrescriptionRecord["status"], string> = {
  PENDING_DISPENSE:
    "border-state-warning/40 bg-state-warning/10 text-state-warning",
  PARTIALLY_DISPENSED: "border-brand/40 bg-accent-dim text-brand",
  DISPENSED:
    "border-state-success/40 bg-state-success/10 text-state-success",
};

export function PrescriptionWorkspace({
  initialPatients,
  initialAppointments,
  initialPrescriptions,
  defaultPatientId,
  defaultAppointmentId,
}: PrescriptionWorkspaceProps): React.JSX.Element {
  const router = useRouter();
  const [patients] = React.useState<DoctorPatientSummary[]>(initialPatients);
  const [prescriptions, setPrescriptions] =
    React.useState<DoctorPrescriptionRecord[]>(initialPrescriptions);

  const initialMatchedPatient =
    defaultPatientId && initialPatients.some((p) => p.id === defaultPatientId)
      ? defaultPatientId
      : initialPatients[0]?.id ?? "";

  const [patientId, setPatientId] = React.useState<string>(initialMatchedPatient);
  const [appointmentId, setAppointmentId] = React.useState<string>(
    defaultAppointmentId ?? ""
  );
  const [diagnosis, setDiagnosis] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [medicines, setMedicines] = React.useState<MedicineDraft[]>([
    { ...EMPTY_MEDICINE },
  ]);
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const syncPrescriptions = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/doctor/prescriptions", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      prescriptions?: DoctorPrescriptionRecord[];
    };
    if (data.prescriptions) setPrescriptions(data.prescriptions);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncPrescriptions,
    intervalMs: 5000,
  });

  const patientAppointments = initialAppointments.filter(
    (a) => a.patient.id === patientId
  );

  function addMedicineRow(): void {
    setMedicines((prev) => [...prev, { ...EMPTY_MEDICINE }]);
  }

  function updateMedicine(
    index: number,
    field: keyof MedicineDraft,
    value: string
  ): void {
    setMedicines((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function removeMedicine(index: number): void {
    if (medicines.length <= 1) return;
    setMedicines((prev) => prev.filter((_, idx) => idx !== index));
  }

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
        appointmentId: appointmentId || "",
        diagnosis,
        notes,
        items: medicines.map((m) => ({
          medicineName: m.medicineName,
          dosage: m.dosage,
          frequency: m.frequency,
          duration: m.duration,
          quantity: Number(m.quantity) || 1,
          instructions: m.instructions,
        })),
      };

      let res: Response;
      if (file) {
        const formData = new FormData();
        formData.set("payload", JSON.stringify(payload));
        formData.set("file", file);
        res = await fetch("/api/doctor/prescriptions", {
          method: "POST",
          body: formData,
        });
      } else {
        res = await fetch("/api/doctor/prescriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = (await res.json()) as {
        prescription?: DoctorPrescriptionRecord;
        error?: string;
      };

      if (!res.ok || !data.prescription) {
        setError(data.error ?? "Unable to issue prescription.");
        return;
      }

      setPrescriptions((prev) => [data.prescription!, ...prev]);
      setDiagnosis("");
      setNotes("");
      setMedicines([{ ...EMPTY_MEDICINE }]);
      setFile(null);
      setSuccessMsg(
        `Prescription issued for ${data.prescription.patientName} (${data.prescription.items.length} medicine(s)) — routed automatically to Hospital Pharmacy & Patient.`
      );
      router.refresh();
    } catch {
      setError("Network error while issuing prescription.");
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

      {/* Structured Prescription Builder */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Pill className="size-4 text-brand" />
            New Structured Prescription (Routes to Hospital Pharmacy)
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Add medicines with dosage, frequency, duration, and quantity. Once
            issued, the list queues immediately for your hospital&apos;s
            Pharmacy team and becomes visible to the patient.
          </CardDescription>
        </CardHeader>

        <CardContent className="px-6">
          {patients.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              No patients are assigned to your practice yet. Once a patient
              books an appointment with you, you can issue prescriptions here.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="rx-patient"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Assigned Patient
                  </label>
                  <select
                    id="rx-patient"
                    value={patientId}
                    onChange={(e) => {
                      setPatientId(e.target.value);
                      setAppointmentId("");
                    }}
                    className="h-10 w-full rounded-xl border border-surface-border bg-elevated px-3 text-sm text-copy-primary outline-none focus:border-brand"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rx-appt"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Link to Appointment (optional)
                  </label>
                  <select
                    id="rx-appt"
                    value={appointmentId}
                    onChange={(e) => setAppointmentId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-surface-border bg-elevated px-3 text-sm text-copy-primary outline-none focus:border-brand"
                  >
                    <option value="">Standalone prescription</option>
                    {patientAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.appointmentNumber} · {a.status} (
                        {new Date(a.scheduledAt).toLocaleDateString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="rx-diagnosis"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Diagnosis / Clinical Impression
                  </label>
                  <Input
                    id="rx-diagnosis"
                    required
                    placeholder="e.g. Acute viral pharyngitis & mild fever"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="rx-notes"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Advice &amp; Follow-up Notes (optional)
                  </label>
                  <Textarea
                    id="rx-notes"
                    rows={1}
                    placeholder="Rest, hydrate, follow up in 5 days if symptoms persist..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="min-h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary"
                  />
                </div>
              </div>

              {/* Dynamic Medicine List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-copy-primary">
                    Medicine List ({medicines.length})
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addMedicineRow}
                    className="h-8 rounded-xl border-brand/40 bg-accent-dim px-3 text-xs font-medium text-brand hover:bg-brand/20"
                  >
                    <Plus className="size-3.5" />
                    Add Medicine
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {medicines.map((med, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-surface-border bg-elevated/70 p-3 sm:grid-cols-12"
                    >
                      <Input
                        required
                        placeholder="Medicine name (e.g. Amoxicillin 500mg)"
                        value={med.medicineName}
                        onChange={(e) =>
                          updateMedicine(idx, "medicineName", e.target.value)
                        }
                        className="h-9 rounded-lg border-surface-border bg-surface text-xs text-copy-primary sm:col-span-3"
                      />
                      <Input
                        required
                        placeholder="Dosage (500mg)"
                        value={med.dosage}
                        onChange={(e) =>
                          updateMedicine(idx, "dosage", e.target.value)
                        }
                        className="h-9 rounded-lg border-surface-border bg-surface font-mono text-xs text-copy-primary sm:col-span-2"
                      />
                      <Input
                        required
                        placeholder="Frequency (Twice daily)"
                        value={med.frequency}
                        onChange={(e) =>
                          updateMedicine(idx, "frequency", e.target.value)
                        }
                        className="h-9 rounded-lg border-surface-border bg-surface text-xs text-copy-primary sm:col-span-2"
                      />
                      <Input
                        required
                        placeholder="Duration (5 days)"
                        value={med.duration}
                        onChange={(e) =>
                          updateMedicine(idx, "duration", e.target.value)
                        }
                        className="h-9 rounded-lg border-surface-border bg-surface text-xs text-copy-primary sm:col-span-2"
                      />
                      <Input
                        required
                        type="number"
                        min={1}
                        max={1000}
                        placeholder="Qty"
                        value={med.quantity}
                        onChange={(e) =>
                          updateMedicine(idx, "quantity", e.target.value)
                        }
                        className="h-9 rounded-lg border-surface-border bg-surface font-mono text-xs text-copy-primary sm:col-span-1"
                      />
                      <div className="flex items-center gap-1 sm:col-span-2">
                        <Input
                          placeholder="Instructions"
                          value={med.instructions}
                          onChange={(e) =>
                            updateMedicine(idx, "instructions", e.target.value)
                          }
                          className="h-9 rounded-lg border-surface-border bg-surface text-xs text-copy-primary"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={medicines.length <= 1}
                          onClick={() => removeMedicine(idx)}
                          aria-label="Remove medicine"
                          className="shrink-0 text-copy-muted hover:text-state-error"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Optional Scanned Prescription Attachment */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-copy-secondary">
                  Optional Signed / Scanned Prescription Attachment (PDF, JPEG,
                  PNG, or WebP · Max 10 MB)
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
                    <span>Attach optional prescription PDF or image</span>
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
                      Issuing Prescription...
                    </>
                  ) : (
                    <>
                      <Send className="size-3.5" />
                      Issue Prescription &amp; Send to Pharmacy
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Issued Prescriptions & Live Dispense Tracker */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold text-copy-primary">
                Issued Prescriptions &amp; Live Pharmacy Status (
                {prescriptions.length})
              </CardTitle>
              <CardDescription className="mt-0.5 text-xs text-copy-muted">
                Tracks dispensing progress in real time as your hospital&apos;s
                Pharmacy fulfills each medicine.
              </CardDescription>
            </div>
            <LiveSyncBadge
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={syncNow}
              label="Live Pharmacy Sync"
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3 px-6">
          {prescriptions.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              No prescriptions issued yet. Create your first structured
              prescription above.
            </p>
          ) : (
            prescriptions.map((rx) => {
              const dispensedCount = rx.items.filter((i) => i.isDispensed).length;
              return (
                <div
                  key={rx.id}
                  className="space-y-3 rounded-2xl border border-surface-border bg-elevated/70 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-copy-primary">
                          {rx.diagnosis}
                        </span>
                        <span
                          className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] font-medium ${DISPENSE_BADGE[rx.status]}`}
                        >
                          {rx.status.replace(/_/g, " ")}
                        </span>
                        {rx.appointmentNumber && (
                          <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                            {rx.appointmentNumber}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-copy-muted">
                        Patient:{" "}
                        <Link
                          href={`/doctor/patients/${rx.patientId}`}
                          className="font-medium text-copy-secondary hover:text-brand"
                        >
                          {rx.patientName}
                        </Link>{" "}
                        · Issued{" "}
                        {new Date(rx.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}{" "}
                        · {dispensedCount}/{rx.items.length} dispensed
                      </p>
                      {rx.notes && (
                        <p className="mt-1 text-copy-secondary">{rx.notes}</p>
                      )}
                    </div>

                    {rx.fileUrl && (
                      <a
                        href={rx.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand hover:bg-brand/20"
                      >
                        Attachment
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {rx.items.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {rx.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-surface-border bg-surface px-3 py-2"
                        >
                          <div>
                            <p className="font-semibold text-copy-primary">
                              {item.medicineName}{" "}
                              <span className="font-mono text-brand">
                                {item.dosage}
                              </span>
                            </p>
                            <p className="text-[11px] text-copy-muted">
                              {item.frequency} · {item.duration} · Qty{" "}
                              <span className="font-mono text-copy-secondary">
                                {item.quantity}
                              </span>
                            </p>
                            {item.instructions && (
                              <p className="text-[11px] text-copy-faint">
                                {item.instructions}
                              </p>
                            )}
                          </div>
                          <span
                            className={`shrink-0 rounded-lg border px-2 py-0.5 font-mono text-[10px] ${
                              item.isDispensed
                                ? "border-state-success/30 bg-state-success/10 text-state-success"
                                : item.isOutOfStock
                                  ? "border-state-error/40 bg-state-error/10 text-state-error"
                                  : "border-state-warning/30 bg-state-warning/10 text-state-warning"
                            }`}
                          >
                            {item.isDispensed
                              ? "DISPENSED"
                              : item.isOutOfStock
                                ? "OUT OF STOCK"
                                : "QUEUED"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
