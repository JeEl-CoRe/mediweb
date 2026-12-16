"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileUp,
  Loader2,
  Pill,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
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

const TIMING_OPTIONS = [
  "In the morning",
  "In the evening",
  "In the night",
] as const;

type TimingOption = (typeof TIMING_OPTIONS)[number];

const MEAL_OPTIONS = ["After meal", "Before meal"] as const;
type MealOption = (typeof MEAL_OPTIONS)[number];

interface MedicineDraft {
  medicineName: string;
  dosage: string;
  timings: TimingOption[];
  days: number;
  quantity: string;
  mealTiming: MealOption;
}

function createEmptyMedicine(): MedicineDraft {
  return {
    medicineName: "",
    dosage: "",
    timings: ["In the morning", "In the night"],
    days: 5,
    quantity: "10",
    mealTiming: "After meal",
  };
}

function TimingMultiSelect({
  selected,
  onToggle,
}: {
  selected: TimingOption[];
  onToggle: (option: TimingOption) => void;
}): React.JSX.Element {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent): void {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const label =
    selected.length === 0 ? "Select timing..." : selected.join(", ");

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="glass-input flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-xs"
      >
        <span
          className={`truncate font-medium ${
            selected.length === 0 ? "text-[#64748B]" : "text-[#0F172A]"
          }`}
        >
          {label}
        </span>
        <ChevronDown
          className={`size-3.5 shrink-0 text-[#475569] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-30 mt-1.5 space-y-1 rounded-2xl border border-white/90 bg-white/95 p-2 shadow-xl shadow-[#00685F]/10 backdrop-blur-xl">
          {TIMING_OPTIONS.map((option) => {
            const isChecked = selected.includes(option);
            return (
              <label
                key={option}
                className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors select-none ${
                  isChecked
                    ? "bg-[#E6F4F1] text-[#003732]"
                    : "text-[#475569] hover:bg-slate-100/80 hover:text-[#0F172A]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggle(option)}
                  className="size-4 cursor-pointer rounded border-slate-300 accent-[#00685F]"
                />
                <span>{option}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

const ACCEPTED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BYTES = 10 * 1024 * 1024;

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
  const [medicines, setMedicines] = React.useState<MedicineDraft[]>(() => [
    createEmptyMedicine(),
  ]);
  const [file, setFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const patientAppointments = initialAppointments.filter(
    (a) => a.patient.id === patientId
  );

  function addMedicineRow(): void {
    setMedicines((prev) => [...prev, createEmptyMedicine()]);
  }

  function updateMedicineField<K extends keyof MedicineDraft>(
    index: number,
    field: K,
    value: MedicineDraft[K]
  ): void {
    setMedicines((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  }

  function toggleMedicineTiming(index: number, option: TimingOption): void {
    setMedicines((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const exists = row.timings.includes(option);
        const nextTimings = exists
          ? row.timings.filter((t) => t !== option)
          : TIMING_OPTIONS.filter(
              (t) => t === option || row.timings.includes(t)
            );
        return { ...row, timings: nextTimings };
      })
    );
  }

  function stepMedicineDays(index: number, delta: number): void {
    setMedicines((prev) =>
      prev.map((row, idx) =>
        idx === index
          ? { ...row, days: Math.max(1, Math.min(365, row.days + delta)) }
          : row
      )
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

    const missingTimingIdx = medicines.findIndex((m) => m.timings.length === 0);
    if (missingTimingIdx !== -1) {
      setError(
        `Medicine #${missingTimingIdx + 1}: tick at least one timing (In the morning, In the evening, or In the night).`
      );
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
          frequency: m.timings.join(", "),
          duration: `${m.days} ${m.days === 1 ? "day" : "days"}`,
          quantity: Number(m.quantity) || 1,
          instructions: m.mealTiming,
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
      setMedicines([createEmptyMedicine()]);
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
    <section className="space-y-7">
      <div className="space-y-1">
        <h1 className="editorial-heading">Structured Prescriptions</h1>
        <p className="text-sm text-[#475569]">
          Issue structured medicine lists that queue immediately for your
          hospital pharmacy and patient.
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

      {/* Structured Prescription Builder */}
      <div className="glass-card space-y-5 p-6 lg:p-8">
        <header className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]">
            <Pill className="size-5 text-[#00685F]" />
            New Structured Prescription
          </h2>
          <p className="text-sm text-[#475569]">
            Add medicines with dosage, multi-select timing, days, meal timing,
            and quantity.
          </p>
        </header>

        {patients.length === 0 ? (
          <p className="glass-inset p-4 text-sm text-[#475569]">
            No patients are assigned to your practice yet. Once a patient books
            an appointment with you, you can issue prescriptions here.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Assigned Patient
                </span>
                <select
                  id="rx-patient"
                  value={patientId}
                  onChange={(e) => {
                    setPatientId(e.target.value);
                    setAppointmentId("");
                  }}
                  className="glass-input h-11 px-3.5 text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.email})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Link to Appointment (optional)
                </span>
                <select
                  id="rx-appt"
                  value={appointmentId}
                  onChange={(e) => setAppointmentId(e.target.value)}
                  className="glass-input h-11 px-3.5 text-sm"
                >
                  <option value="">Standalone prescription</option>
                  {patientAppointments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.appointmentNumber} · {a.status} (
                      {new Date(a.scheduledAt).toLocaleDateString("en-IN")})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Diagnosis / Clinical Impression
                </span>
                <input
                  id="rx-diagnosis"
                  required
                  placeholder="e.g. Acute viral pharyngitis & mild fever"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="glass-input h-11 px-4 text-sm"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Advice &amp; Follow-up Notes (optional)
                </span>
                <input
                  id="rx-notes"
                  placeholder="Rest, hydrate, follow up in 5 days if symptoms persist..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="glass-input h-11 px-4 text-sm"
                />
              </label>
            </div>

            {/* Dynamic Medicine List */}
            <div className="glass-inset space-y-4 p-4 lg:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-[#0F172A]">
                  Medicine List ({medicines.length})
                </span>
                <button
                  type="button"
                  onClick={addMedicineRow}
                  className="glass-btn-secondary px-4 py-1.5 text-xs"
                >
                  <Plus className="size-3.5 text-[#00685F]" />
                  Add Medicine
                </button>
              </div>

              <div className="space-y-3">
                {medicines.map((med, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-2xl border border-white/85 bg-white/45 p-4 backdrop-blur-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#E6F4F1] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#003732]">
                        Medicine #{idx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={medicines.length <= 1}
                        onClick={() => removeMedicine(idx)}
                        aria-label="Remove medicine"
                        className="inline-flex size-8 items-center justify-center rounded-full text-[#475569] transition-colors hover:bg-[#FFE4E6]/80 hover:text-[#E11D48] disabled:opacity-35"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="space-y-1 sm:col-span-4">
                        <label className="text-xs font-bold text-[#475569]">
                          Medicine Name
                        </label>
                        <input
                          required
                          placeholder="e.g. Amoxicillin 500mg"
                          value={med.medicineName}
                          onChange={(e) =>
                            updateMedicineField(
                              idx,
                              "medicineName",
                              e.target.value
                            )
                          }
                          className="glass-input h-10 w-full px-3 text-sm"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-bold text-[#475569]">
                          Dosage
                        </label>
                        <input
                          required
                          placeholder="500mg"
                          value={med.dosage}
                          onChange={(e) =>
                            updateMedicineField(idx, "dosage", e.target.value)
                          }
                          className="glass-input h-10 w-full px-3 font-mono text-xs"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-6">
                        <label className="text-xs font-bold text-[#475569]">
                          When to Take (Tick One or More)
                        </label>
                        <TimingMultiSelect
                          selected={med.timings}
                          onToggle={(option) =>
                            toggleMedicineTiming(idx, option)
                          }
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-4">
                        <label className="text-xs font-bold text-[#475569]">
                          Duration (Days)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Decrease days"
                            onClick={() => stepMedicineDays(idx, -1)}
                            disabled={med.days <= 1}
                            className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0"
                          >
                            <ChevronDown className="size-4" />
                          </button>
                          <div className="relative flex-1">
                            <input
                              required
                              type="number"
                              min={1}
                              max={365}
                              value={med.days}
                              onChange={(e) =>
                                updateMedicineField(
                                  idx,
                                  "days",
                                  Math.max(
                                    1,
                                    Math.min(365, Number(e.target.value) || 1)
                                  )
                                )
                              }
                              className="glass-input h-10 w-full pr-12 pl-3 text-center font-mono text-xs"
                            />
                            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-[#475569]">
                              {med.days === 1 ? "day" : "days"}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label="Increase days"
                            onClick={() => stepMedicineDays(idx, 1)}
                            disabled={med.days >= 365}
                            className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0"
                          >
                            <ChevronUp className="size-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <label className="text-xs font-bold text-[#475569]">
                          Quantity
                        </label>
                        <input
                          required
                          type="number"
                          min={1}
                          max={1000}
                          placeholder="Qty"
                          value={med.quantity}
                          onChange={(e) =>
                            updateMedicineField(idx, "quantity", e.target.value)
                          }
                          className="glass-input h-10 w-full px-3 font-mono text-xs"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-5">
                        <label className="text-xs font-bold text-[#475569]">
                          Meal Timing
                        </label>
                        <select
                          aria-label={`Meal timing for medicine ${idx + 1}`}
                          value={med.mealTiming}
                          onChange={(e) =>
                            updateMedicineField(
                              idx,
                              "mealTiming",
                              e.target.value as MealOption
                            )
                          }
                          className="glass-input h-10 w-full px-3 text-xs"
                        >
                          {MEAL_OPTIONS.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer: Optional Attachment + Submit */}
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
                  <span>Attach Optional Signed Scan (PDF/Image · Max 10 MB)</span>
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
                    Issuing Prescription...
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    Issue Prescription &amp; Send to Pharmacy
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Issued Prescriptions History */}
      <div className="space-y-4">
        <div>
          <h2 className="editorial-heading">
            Issued Prescriptions ({prescriptions.length})
          </h2>
          <p className="text-sm text-[#475569]">
            Prescriptions written by you and sent to your hospital&apos;s
            Pharmacy and patients.
          </p>
        </div>

        {prescriptions.length === 0 ? (
          <div className="glass-card p-8 text-center text-sm text-[#475569]">
            No prescriptions issued yet. Create your first structured
            prescription above.
          </div>
        ) : (
          <div className="space-y-4">
            {prescriptions.map((rx) => (
              <article key={rx.id} className="glass-card space-y-4 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0F172A]">
                        {rx.diagnosis}
                      </h3>
                      {rx.appointmentNumber && (
                        <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-2.5 py-0.5 font-mono text-xs text-[#003732]">
                          {rx.appointmentNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#475569]">
                      Patient:{" "}
                      <Link
                        href={`/doctor/patients/${rx.patientId}`}
                        className="font-bold text-[#0F172A] hover:text-[#00685F]"
                      >
                        {rx.patientName}
                      </Link>{" "}
                      · Issued{" "}
                      <span className="font-mono">
                        {new Date(rx.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>{" "}
                      · {rx.items.length} medicine(s)
                    </p>
                    {rx.notes && (
                      <p className="text-sm text-[#0F172A]">{rx.notes}</p>
                    )}
                  </div>

                  {rx.fileUrl && (
                    <a
                      href={rx.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn-primary shrink-0 px-4 py-1.5 text-xs"
                    >
                      Attachment
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>

                {rx.items.length > 0 && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {rx.items.map((item) => (
                      <div key={item.id} className="glass-inset px-4 py-3">
                        <p className="text-sm font-bold text-[#0F172A]">
                          {item.medicineName}{" "}
                          <span className="rounded-full bg-[#E6F4F1] px-2 py-0.5 font-mono text-[11px] font-medium text-[#003732]">
                            {item.dosage}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-[#475569]">
                          {item.frequency} · {item.duration} · Qty{" "}
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {item.quantity}
                          </span>
                          {item.instructions ? ` · ${item.instructions}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
