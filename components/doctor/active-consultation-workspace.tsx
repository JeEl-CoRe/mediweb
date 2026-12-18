"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileText,
  FileUp,
  Loader2,
  Pill,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { DoctorAppointmentItem } from "@/lib/services/doctor-appointments";
import { DOCTOR_REPORT_TYPES } from "@/lib/validators/doctor";
import { formatWeightDisplay, hasAnyVitals } from "@/lib/vitals";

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

const ACCEPTED_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_BYTES = 10 * 1024 * 1024;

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
  disabled,
  onToggle,
}: {
  selected: TimingOption[];
  disabled?: boolean;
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
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="glass-input flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-xs disabled:opacity-60"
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

      {open && !disabled && (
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

export interface ActiveConsultationWorkspaceProps {
  appointment: DoctorAppointmentItem;
  todayIsoDate: string;
  waitingAfterCurrentCount: number;
  onCompleted: (message: string) => Promise<void>;
}

export function ActiveConsultationWorkspace({
  appointment,
  todayIsoDate,
  waitingAfterCurrentCount,
  onCompleted,
}: ActiveConsultationWorkspaceProps): React.JSX.Element {
  // Medical Report state
  const [reportType, setReportType] = React.useState<string>(
    DOCTOR_REPORT_TYPES[0]
  );
  const [recordedAt, setRecordedAt] = React.useState<string>(todayIsoDate);
  const [reportTitle, setReportTitle] = React.useState("");
  const [reportSummary, setReportSummary] = React.useState("");
  const [reportFile, setReportFile] = React.useState<File | null>(null);
  const [reportSent, setReportSent] = React.useState(false);

  // Prescription state
  const [rxDiagnosis, setRxDiagnosis] = React.useState("");
  const [rxNotes, setRxNotes] = React.useState("");
  const [medicines, setMedicines] = React.useState<MedicineDraft[]>(() => [
    createEmptyMedicine(),
  ]);
  const [rxFile, setRxFile] = React.useState<File | null>(null);
  const [rxSent, setRxSent] = React.useState(false);

  // Submission state
  const [submitting, setSubmitting] = React.useState(false);
  const [progressLabel, setProgressLabel] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);

  const scheduledDateObj = new Date(appointment.scheduledAt);
  const formattedDateOnly = scheduledDateObj.toLocaleDateString("en-IN", {
    dateStyle: "medium",
  });
  const formattedTimeOnly = scheduledDateObj.toLocaleTimeString("en-IN", {
    timeStyle: "short",
  });

  const isWalkInEmailAccount = appointment.patient.email.endsWith(
    "@walkin.mediweb.local"
  );
  const isWalkIn =
    appointment.appointmentNumber.startsWith("WLK-") || isWalkInEmailAccount;
  const hasAllergyAlert =
    Boolean(appointment.patient.allergies) &&
    appointment.patient.allergies!.toLowerCase() !== "none reported" &&
    appointment.patient.allergies!.toLowerCase() !== "none";

  const hasReportInput =
    reportTitle.trim().length > 0 ||
    reportSummary.trim().length > 0 ||
    reportFile !== null;

  const activeMedicineRows = medicines.filter(
    (m) => m.medicineName.trim().length > 0 || m.dosage.trim().length > 0
  );
  const hasRxInput =
    rxDiagnosis.trim().length > 0 ||
    rxNotes.trim().length > 0 ||
    rxFile !== null ||
    activeMedicineRows.length > 0;

  function handleReportFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ): void {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!ACCEPTED_MIMES.has(selected.type)) {
      setError(
        "Medical Report attachment must be a valid PDF, JPEG, PNG, or WebP file."
      );
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("Medical Report attachment must be 10 MB or smaller.");
      return;
    }
    setError(null);
    setReportFile(selected);
  }

  function handleRxFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ): void {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!ACCEPTED_MIMES.has(selected.type)) {
      setError(
        "Prescription scan must be a valid PDF, JPEG, PNG, or WebP file."
      );
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("Prescription scan must be 10 MB or smaller.");
      return;
    }
    setError(null);
    setRxFile(selected);
  }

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

  async function handleCompleteConsultation(): Promise<void> {
    setError(null);

    const shouldSendReport = hasReportInput && !reportSent;
    const shouldSendRx = hasRxInput && !rxSent;

    // 1. Client-side validation BEFORE sending anything so no partial work occurs on typos
    if (shouldSendReport) {
      if (reportTitle.trim().length < 3) {
        setError(
          "Medical Report: Please enter a Report Title (at least 3 characters), or clear the report fields if not needed."
        );
        return;
      }
      if (reportSummary.trim().length < 10) {
        setError(
          "Medical Report: Please enter at least 10 characters in Clinical Findings, Diagnosis & Recommendations."
        );
        return;
      }
    }

    const effectiveDiagnosis =
      rxDiagnosis.trim() || (hasReportInput ? reportTitle.trim() : "");

    let medicinesToSend: MedicineDraft[] = [];
    if (shouldSendRx) {
      if (effectiveDiagnosis.length < 3) {
        setError(
          "Prescription: Please enter a Diagnosis / Clinical Impression (at least 3 characters)."
        );
        return;
      }

      medicinesToSend = medicines.filter(
        (m) => m.medicineName.trim().length > 0 || m.dosage.trim().length > 0
      );

      if (medicinesToSend.length === 0) {
        setError(
          "Prescription: Add at least one medicine (name & dosage), or clear the prescription fields if no medicines are needed."
        );
        return;
      }

      for (let i = 0; i < medicinesToSend.length; i += 1) {
        const med = medicinesToSend[i];
        const rowNum = i + 1;
        if (med.medicineName.trim().length < 2) {
          setError(
            `Prescription Medicine #${rowNum}: Enter a medicine name (at least 2 characters).`
          );
          return;
        }
        if (med.dosage.trim().length < 1) {
          setError(
            `Prescription Medicine #${rowNum}: Enter a dosage (e.g. 500mg).`
          );
          return;
        }
        if (med.timings.length === 0) {
          setError(
            `Prescription Medicine #${rowNum}: Tick at least one timing (In the morning, In the evening, or In the night).`
          );
          return;
        }
        if (!Number.isInteger(med.days) || med.days < 1 || med.days > 365) {
          setError(
            `Prescription Medicine #${rowNum}: Duration must be between 1 and 365 days.`
          );
          return;
        }
        const qty = Number(med.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 1000) {
          setError(
            `Prescription Medicine #${rowNum}: Quantity must be a whole number between 1 and 1000.`
          );
          return;
        }
      }
    }

    setSubmitting(true);
    const completedActions: string[] = [];

    try {
      // Step 1: Publish Medical Report to Patient Portal (if filled)
      if (shouldSendReport) {
        setProgressLabel("Publishing medical report to patient...");
        const reportPayload = {
          patientId: appointment.patient.id,
          title: reportTitle.trim(),
          reportType,
          summary: reportSummary.trim(),
          recordedAt,
        };

        let reportRes: Response;
        if (reportFile) {
          const formData = new FormData();
          formData.set("payload", JSON.stringify(reportPayload));
          formData.set("file", reportFile);
          reportRes = await fetch("/api/doctor/reports", {
            method: "POST",
            body: formData,
          });
        } else {
          reportRes = await fetch("/api/doctor/reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(reportPayload),
          });
        }

        const reportData = (await reportRes.json()) as { error?: string };
        if (!reportRes.ok) {
          setError(
            reportData.error ?? "Unable to publish medical report to patient."
          );
          return;
        }

        setReportSent(true);
        completedActions.push("Medical Report sent to Patient");
      } else if (reportSent) {
        completedActions.push("Medical Report sent to Patient");
      }

      // Step 2: Issue Structured Prescription to Hospital Pharmacy & Patient Portal (if filled)
      if (shouldSendRx) {
        setProgressLabel("Sending medicines to hospital pharmacy...");
        const rxPayload = {
          patientId: appointment.patient.id,
          appointmentId: appointment.id,
          diagnosis: effectiveDiagnosis,
          notes: rxNotes.trim(),
          items: medicinesToSend.map((m) => ({
            medicineName: m.medicineName.trim(),
            dosage: m.dosage.trim(),
            frequency: m.timings.join(", "),
            duration: `${m.days} ${m.days === 1 ? "day" : "days"}`,
            quantity: Number(m.quantity),
            instructions: m.mealTiming,
          })),
        };

        let rxRes: Response;
        if (rxFile) {
          const formData = new FormData();
          formData.set("payload", JSON.stringify(rxPayload));
          formData.set("file", rxFile);
          rxRes = await fetch("/api/doctor/prescriptions", {
            method: "POST",
            body: formData,
          });
        } else {
          rxRes = await fetch("/api/doctor/prescriptions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(rxPayload),
          });
        }

        const rxData = (await rxRes.json()) as { error?: string };
        if (!rxRes.ok) {
          setError(
            rxData.error ??
              "Unable to send prescription to pharmacy. Any saved report will not be duplicated on retry."
          );
          return;
        }

        setRxSent(true);
        completedActions.push(
          `Prescription (${medicinesToSend.length} medicine${medicinesToSend.length === 1 ? "" : "s"}) sent to Pharmacy & Patient`
        );
      } else if (rxSent) {
        completedActions.push("Prescription sent to Pharmacy & Patient");
      }

      // Step 3: Mark Appointment Completed (advances FIFO queue & updates Receptionist)
      setProgressLabel("Completing appointment & advancing queue...");
      const completeRes = await fetch(
        `/api/doctor/appointments/${appointment.id}/complete`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: "" }),
        }
      );

      const completeData = (await completeRes.json()) as {
        appointmentNumber?: string;
        remainingInQueue?: number;
        error?: string;
      };

      if (!completeRes.ok) {
        setError(
          completeData.error ??
            "Unable to mark consultation completed. Saved report/prescription will not be duplicated on retry."
        );
        return;
      }

      const actionsText =
        completedActions.length > 0
          ? ` ${completedActions.join(" · ")}.`
          : "";
      const nextNotice =
        (completeData.remainingInQueue ?? 0) > 0
          ? " Next waiting patient loaded — Receptionist notified to call them in."
          : " Your waiting queue is now clear.";

      await onCompleted(
        `${completeData.appointmentNumber ?? appointment.appointmentNumber} marked COMPLETED.${actionsText}${nextNotice}`
      );
    } catch {
      setError("Network error while completing consultation. Please retry.");
    } finally {
      setSubmitting(false);
      setProgressLabel("");
    }
  }

  const patientInitial =
    appointment.patient.name.trim().charAt(0).toUpperCase() || "P";

  return (
    <div className="space-y-5">
      {/* Cardless Clinical EMR Patient Header (Reference Structure & Colors on MediWeb Theme) */}
      <section className="space-y-3 border-b border-slate-300/50 pb-5">
        {/* Row 1: Warm Gold Initials Avatar + Outlined Pills & Uppercase Name (Left) + Periwinkle Pill (Right) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-13 shrink-0 items-center justify-center rounded-full bg-[#ECC754] font-sans text-2xl font-extrabold text-white shadow-sm sm:size-14">
              {patientInitial}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-slate-300/90 bg-white/80 px-3 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#334155] uppercase">
                  ({appointment.appointmentNumber})
                </span>
                {(appointment.patient.gender ||
                  appointment.patient.age !== null) && (
                  <span className="rounded-full border border-slate-300/90 bg-white/80 px-3 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#334155] uppercase">
                    {[
                      appointment.patient.gender,
                      appointment.patient.age !== null
                        ? `(${appointment.patient.age}Y)`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E7A56]/35 bg-[#E8F8F0]/90 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#135D41] uppercase">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#10B981]" />
                  Current Patient
                </span>
                <span className="rounded-full border border-slate-300/90 bg-white/80 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#334155] uppercase">
                  {isWalkIn ? "Walk-In" : "App Booking"} · {appointment.status}
                </span>
                {hasAllergyAlert && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#F3B8C8] bg-[#FCEBF0] px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#9F1239] uppercase">
                    <AlertTriangle className="size-3 shrink-0" />
                    Allergy: {appointment.patient.allergies}
                  </span>
                )}
              </div>

              <Link
                href={`/doctor/patients/${appointment.patient.id}`}
                className="block truncate font-sans text-2xl leading-tight font-extrabold tracking-tight text-[#1E293B] uppercase transition-colors hover:text-[#00685F] sm:text-[26px]"
              >
                {appointment.patient.name}
              </Link>
            </div>
          </div>

          <Link
            href={`/doctor/patients/${appointment.patient.id}`}
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#C7DAFA] bg-[#DFE9FC] px-4 py-2 text-sm font-bold text-[#1D4ED8] transition-colors hover:bg-[#D0E0FC]"
          >
            Patient History
          </Link>
        </div>

        {/* Row 2: Soft Mint-Green VITAL SIGNS Strip (Exact Reference EMR Style) */}
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5 rounded-xl border border-[#A7DFC6] bg-[#E8F8F0]/90 px-4 py-3 backdrop-blur-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#1E293B] uppercase">
              <Activity className="size-4 text-[#1E7A56]" />
              VITAL SIGNS:
            </span>

            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                BP
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums ${
                  appointment.vitals.bp
                    ? "border-[#1E7A56]/65 bg-white/90 text-[#135D41]"
                    : "border-amber-400/70 bg-amber-50/90 text-amber-800"
                }`}
              >
                {appointment.vitals.bp
                  ? `${appointment.vitals.bp} MMHG`
                  : "Pending"}
              </span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                PULSE
              </span>
              <span className="rounded-md border border-[#1E7A56]/65 bg-white/90 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums text-[#135D41]">
                {appointment.vitals.pulse !== null
                  ? `${appointment.vitals.pulse} BPM`
                  : "—"}
              </span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                WEIGHT
              </span>
              <span
                className={`rounded-md border px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums ${
                  appointment.vitals.weightKg !== null
                    ? "border-[#1E7A56]/65 bg-white/90 text-[#135D41]"
                    : "border-amber-400/70 bg-amber-50/90 text-amber-800"
                }`}
              >
                {appointment.vitals.weightKg !== null
                  ? formatWeightDisplay(appointment.vitals.weightKg)
                  : "Pending"}
              </span>
            </div>

            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
                SUGAR
              </span>
              <span className="rounded-md border border-[#1E7A56]/65 bg-white/90 px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums text-[#135D41]">
                {appointment.vitals.sugar !== null
                  ? `${appointment.vitals.sugar} mg/dL`
                  : "—"}
              </span>
            </div>
          </div>

          {!appointment.vitals.recordedForThisVisit && (
            <span className="rounded-full border border-amber-400/60 bg-amber-50/95 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              {hasAnyVitals(appointment.vitals)
                ? "Previous visit vitals · Awaiting fresh update"
                : "Awaiting receptionist entry"}
            </span>
          )}
        </div>

        {/* Row 2b: Slim Patient Contact & Clinical Info Metadata Bar */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/80 bg-white/65 px-4 py-2 text-xs backdrop-blur-sm">
          <div className="inline-flex items-center gap-1.5">
            <span className="font-bold tracking-wide text-[#64748B] uppercase">
              PHONE:
            </span>
            <span className="font-mono font-bold tabular-nums text-[#0F172A]">
              {appointment.patient.phone || "Not provided"}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="font-bold tracking-wide text-[#64748B] uppercase">
              DATE &amp; TIME:
            </span>
            <span className="font-mono font-bold tabular-nums text-[#0F172A]">
              {formattedDateOnly} · {formattedTimeOnly}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="font-bold tracking-wide text-[#64748B] uppercase">
              BLOOD:
            </span>
            <span className="font-mono font-bold text-[#0F172A]">
              {appointment.patient.bloodGroup || "Not recorded"}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span className="font-bold tracking-wide text-[#64748B] uppercase">
              ALLERGIES:
            </span>
            <span
              className={`font-mono font-bold ${
                hasAllergyAlert ? "text-[#9F1239]" : "text-[#0F172A]"
              }`}
            >
              {hasAllergyAlert
                ? appointment.patient.allergies
                : "No known allergies"}
            </span>
          </div>

          {!isWalkInEmailAccount && (
            <div className="inline-flex items-center gap-1.5">
              <span className="font-bold tracking-wide text-[#64748B] uppercase">
                EMAIL:
              </span>
              <span className="font-mono font-semibold text-[#334155]">
                {appointment.patient.email}
              </span>
            </div>
          )}
        </div>

        {/* Row 3: Soft Blush-Pink Complaints / Reason for Visit Strip */}
        <div className="flex flex-wrap items-baseline gap-2.5 rounded-xl border border-[#F3B8C8] bg-[#FCEBF0]/90 px-4 py-3 backdrop-blur-sm">
          <span className="text-xs font-extrabold tracking-wider text-[#334155] uppercase">
            COMPLAINTS / REASON FOR VISIT:
          </span>
          <span className="text-base font-bold text-[#1E293B]">
            {appointment.reason || "Not specified"}
          </span>
        </div>
      </section>

      {/* CARD 3: Full Medical Report Portion */}
      <section className="glass-card space-y-5 p-6 lg:p-7">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]">
              <FileText className="size-5 text-[#00685F]" />
              Medical Report
            </h3>
            <p className="text-sm text-[#475569]">
              Clinical consultation summary synced directly to{" "}
              <strong className="text-[#0F172A]">
                {appointment.patient.name}
              </strong>
              &apos;s Patient Medical Reports upon completion.
            </p>
          </div>
          {reportSent ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00685F]/35 bg-[#E6F4F1] px-3.5 py-1 text-xs font-bold text-[#003732]">
              <CheckCircle2 className="size-3.5 text-[#00685F]" />
              Sent to Patient
            </span>
          ) : hasReportInput ? (
            <span className="rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3.5 py-1 text-xs font-bold text-[#003732]">
              Will Send to Patient
            </span>
          ) : (
            <span className="rounded-full border border-white/80 bg-white/55 px-3.5 py-1 text-xs font-semibold text-[#475569]">
              Optional · Leave blank to skip
            </span>
          )}
        </header>

        <div className="space-y-4">
          {hasAnyVitals(appointment.vitals) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-[#A7DFC6] bg-[#E8F8F0]/80 px-4 py-2.5 text-xs text-[#135D41]">
              <span className="inline-flex items-center gap-1.5 font-extrabold uppercase">
                <Activity className="size-3.5 text-[#1E7A56]" />
                Auto-attached to Final Report:
              </span>
              {appointment.vitals.bp && (
                <span className="font-mono font-bold">
                  BP {appointment.vitals.bp} mmHg
                </span>
              )}
              {appointment.vitals.weightKg !== null && (
                <span className="font-mono font-bold">
                  Weight {formatWeightDisplay(appointment.vitals.weightKg)}
                </span>
              )}
              {appointment.vitals.pulse !== null && (
                <span className="font-mono font-bold">
                  Pulse {appointment.vitals.pulse} BPM
                </span>
              )}
              {appointment.vitals.sugar !== null && (
                <span className="font-mono font-bold">
                  Sugar {appointment.vitals.sugar} mg/dL
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Report Category
              </span>
              <select
                id="consult-rep-type"
                disabled={submitting || reportSent}
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="glass-input h-11 px-3.5 text-sm disabled:opacity-60"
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
                id="consult-rep-date"
                type="date"
                disabled={submitting || reportSent}
                value={recordedAt}
                onChange={(e) => setRecordedAt(e.target.value)}
                className="glass-input h-11 px-3.5 font-mono text-sm disabled:opacity-60"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#0F172A]">
              Report Title
            </span>
            <input
              id="consult-rep-title"
              disabled={submitting || reportSent}
              placeholder="e.g. Cardiology Consultation & Blood Pressure Evaluation"
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              className="glass-input h-11 px-4 text-sm disabled:opacity-60"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#0F172A]">
              Clinical Findings, Diagnosis &amp; Recommendations
            </span>
            <textarea
              id="consult-rep-summary"
              disabled={submitting || reportSent}
              rows={4}
              placeholder="Write detailed examination findings, vitals, clinical impressions, and care recommendations..."
              value={reportSummary}
              onChange={(e) => setReportSummary(e.target.value)}
              className="glass-input px-4 py-3 text-sm leading-relaxed disabled:opacity-60"
            />
          </label>

          <div className="pt-1">
            {reportFile ? (
              <div className="inline-flex items-center gap-3 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/80 px-4 py-2 text-xs">
                <span className="max-w-[260px] truncate font-bold text-[#003732]">
                  {reportFile.name} ({(reportFile.size / 1024).toFixed(1)} KB)
                </span>
                {!reportSent && !submitting && (
                  <button
                    type="button"
                    onClick={() => setReportFile(null)}
                    className="inline-flex items-center gap-1 font-bold text-[#881337] hover:underline"
                  >
                    <X className="size-3.5" />
                    Remove
                  </button>
                )}
              </div>
            ) : (
              <label
                className={`inline-flex items-center gap-2 rounded-full border border-dashed border-[#00685F]/40 bg-white/45 px-4 py-2.5 text-xs font-bold text-[#475569] backdrop-blur-md transition-colors ${
                  submitting || reportSent
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:bg-white/75 hover:text-[#0F172A]"
                }`}
              >
                <FileUp className="size-4 text-[#00685F]" />
                <span>Attach Supporting PDF or Image (Max 10 MB)</span>
                <input
                  type="file"
                  disabled={submitting || reportSent}
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleReportFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>
      </section>

      {/* CARD 4: Full Structured Prescription Portion */}
      <section className="glass-card space-y-5 p-6 lg:p-7">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]">
              <Pill className="size-5 text-[#00685F]" />
              Structured Prescription
            </h3>
            <p className="text-sm text-[#475569]">
              Add medicines with dosage, multi-select timing, days, meal timing,
              and quantity — queued to Hospital Pharmacy &amp; Patient upon
              completion.
            </p>
          </div>
          {rxSent ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00685F]/35 bg-[#E6F4F1] px-3.5 py-1 text-xs font-bold text-[#003732]">
              <CheckCircle2 className="size-3.5 text-[#00685F]" />
              Sent to Pharmacy &amp; Patient
            </span>
          ) : hasRxInput ? (
            <span className="rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/85 px-3.5 py-1 text-xs font-bold text-[#003732]">
              Will Send {activeMedicineRows.length} Medicine
              {activeMedicineRows.length === 1 ? "" : "s"} to Pharmacy
            </span>
          ) : (
            <span className="rounded-full border border-white/80 bg-white/55 px-3.5 py-1 text-xs font-semibold text-[#475569]">
              Optional · Leave blank to skip
            </span>
          )}
        </header>

        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Diagnosis / Clinical Impression
              </span>
              <input
                id="consult-rx-diagnosis"
                disabled={submitting || rxSent}
                placeholder={
                  reportTitle.trim().length >= 3
                    ? `Defaults to "${reportTitle.trim()}" if left blank`
                    : "e.g. Acute viral pharyngitis & mild fever"
                }
                value={rxDiagnosis}
                onChange={(e) => setRxDiagnosis(e.target.value)}
                className="glass-input h-11 px-4 text-sm disabled:opacity-60"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Advice &amp; Follow-up Instructions (optional)
              </span>
              <input
                id="consult-rx-notes"
                disabled={submitting || rxSent}
                placeholder="Rest, hydrate, follow up in 5 days if symptoms persist..."
                value={rxNotes}
                onChange={(e) => setRxNotes(e.target.value)}
                className="glass-input h-11 px-4 text-sm disabled:opacity-60"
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
                disabled={submitting || rxSent}
                onClick={addMedicineRow}
                className="glass-btn-secondary px-4 py-1.5 text-xs disabled:opacity-50"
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
                      disabled={medicines.length <= 1 || submitting || rxSent}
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
                        disabled={submitting || rxSent}
                        placeholder="e.g. Amoxicillin 500mg"
                        value={med.medicineName}
                        onChange={(e) =>
                          updateMedicineField(
                            idx,
                            "medicineName",
                            e.target.value
                          )
                        }
                        className="glass-input h-10 w-full px-3 text-sm disabled:opacity-60"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-bold text-[#475569]">
                        Dosage
                      </label>
                      <input
                        disabled={submitting || rxSent}
                        placeholder="500mg"
                        value={med.dosage}
                        onChange={(e) =>
                          updateMedicineField(idx, "dosage", e.target.value)
                        }
                        className="glass-input h-10 w-full px-3 font-mono text-xs disabled:opacity-60"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-6">
                      <label className="text-xs font-bold text-[#475569]">
                        When to Take (Tick One or More)
                      </label>
                      <TimingMultiSelect
                        selected={med.timings}
                        disabled={submitting || rxSent}
                        onToggle={(option) => toggleMedicineTiming(idx, option)}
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
                          disabled={med.days <= 1 || submitting || rxSent}
                          className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0 disabled:opacity-50"
                        >
                          <ChevronDown className="size-4" />
                        </button>
                        <div className="relative flex-1">
                          <input
                            type="number"
                            disabled={submitting || rxSent}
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
                            className="glass-input h-10 w-full pr-12 pl-3 text-center font-mono text-xs disabled:opacity-60"
                          />
                          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-[#475569]">
                            {med.days === 1 ? "day" : "days"}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label="Increase days"
                          onClick={() => stepMedicineDays(idx, 1)}
                          disabled={med.days >= 365 || submitting || rxSent}
                          className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0 disabled:opacity-50"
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
                        type="number"
                        disabled={submitting || rxSent}
                        min={1}
                        max={1000}
                        placeholder="Qty"
                        value={med.quantity}
                        onChange={(e) =>
                          updateMedicineField(idx, "quantity", e.target.value)
                        }
                        className="glass-input h-10 w-full px-3 font-mono text-xs disabled:opacity-60"
                      />
                    </div>

                    <div className="space-y-1 sm:col-span-5">
                      <label className="text-xs font-bold text-[#475569]">
                        Meal Timing
                      </label>
                      <select
                        aria-label={`Meal timing for medicine ${idx + 1}`}
                        disabled={submitting || rxSent}
                        value={med.mealTiming}
                        onChange={(e) =>
                          updateMedicineField(
                            idx,
                            "mealTiming",
                            e.target.value as MealOption
                          )
                        }
                        className="glass-input h-10 w-full px-3 text-xs disabled:opacity-60"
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

          <div className="pt-1">
            {rxFile ? (
              <div className="inline-flex items-center gap-3 rounded-full border border-[#00685F]/35 bg-[#E6F4F1]/80 px-4 py-2 text-xs">
                <span className="max-w-[260px] truncate font-bold text-[#003732]">
                  {rxFile.name} ({(rxFile.size / 1024).toFixed(1)} KB)
                </span>
                {!rxSent && !submitting && (
                  <button
                    type="button"
                    onClick={() => setRxFile(null)}
                    className="inline-flex items-center gap-1 font-bold text-[#881337] hover:underline"
                  >
                    <X className="size-3.5" />
                    Remove
                  </button>
                )}
              </div>
            ) : (
              <label
                className={`inline-flex items-center gap-2 rounded-full border border-dashed border-[#00685F]/40 bg-white/45 px-4 py-2.5 text-xs font-bold text-[#475569] backdrop-blur-md transition-colors ${
                  submitting || rxSent
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer hover:bg-white/75 hover:text-[#0F172A]"
                }`}
              >
                <FileUp className="size-4 text-[#00685F]" />
                <span>Attach Optional Signed Scan (PDF/Image · Max 10 MB)</span>
                <input
                  type="file"
                  disabled={submitting || rxSent}
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleRxFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>
      </section>

      {/* CARD 5 (END): Mark as Complete & Dispatch Workflows */}
      <section className="glass-card space-y-4 border-[#00685F]/35 p-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-4 py-3 text-xs font-bold text-[#881337]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5 text-xs sm:text-sm">
            <p className="font-bold text-[#0F172A]">
              Actions performed on Mark as Complete:
            </p>
            <ul className="space-y-1 text-[#475569]">
              <li className="flex items-center gap-2">
                <span
                  className={`size-2 shrink-0 rounded-full ${
                    reportSent || hasReportInput
                      ? "bg-[#00685F]"
                      : "bg-slate-300"
                  }`}
                />
                <span>
                  {reportSent
                    ? `Medical Report already sent to ${appointment.patient.name}.`
                    : hasReportInput
                      ? `Publish Medical Report directly to ${appointment.patient.name}'s Patient Portal.`
                      : "No Medical Report entered (will be skipped)."}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span
                  className={`size-2 shrink-0 rounded-full ${
                    rxSent || hasRxInput ? "bg-[#00685F]" : "bg-slate-300"
                  }`}
                />
                <span>
                  {rxSent
                    ? "Prescription already sent to Hospital Pharmacy & Patient."
                    : hasRxInput
                      ? `Send Prescription (${activeMedicineRows.length} medicine${activeMedicineRows.length === 1 ? "" : "s"}) to Hospital Pharmacy & ${appointment.patient.name}.`
                      : "No Prescription entered (will be skipped)."}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full bg-[#00685F]" />
                <span>
                  Mark{" "}
                  <strong className="font-mono text-[#0F172A]">
                    {appointment.appointmentNumber}
                  </strong>{" "}
                  Completed
                  {waitingAfterCurrentCount > 0
                    ? " & notify Receptionist to call the next waiting patient."
                    : " & update Receptionist queue automatically."}
                </span>
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleCompleteConsultation}
            className="glass-btn-solid h-12 shrink-0 px-7 text-sm"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {progressLabel || "Completing..."}
              </>
            ) : (
              <>
                <ClipboardCheck className="size-4" />
                {waitingAfterCurrentCount > 0
                  ? "Mark as Complete & Call Next"
                  : "Mark as Complete"}
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
