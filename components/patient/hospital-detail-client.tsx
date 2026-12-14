"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Stethoscope,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { HospitalDetailData } from "@/lib/services/patient-discovery";
import type { PatientAppointmentItem } from "@/lib/services/patient-appointments";

interface HospitalDetailClientProps {
  hospital: HospitalDetailData;
}

type BookingTarget =
  | { kind: "DOCTOR"; doctor: HospitalDetailData["doctors"][number] }
  | { kind: "BED"; bed: HospitalDetailData["beds"][number] };

const BED_TYPES = [
  "ALL",
  "GENERAL",
  "SEMI_PRIVATE",
  "PRIVATE",
  "ICU",
  "EMERGENCY",
] as const;

function getDefaultDateString(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

export function HospitalDetailClient({
  hospital: initialHospital,
}: HospitalDetailClientProps): React.JSX.Element {
  const router = useRouter();
  const [hospital, setHospital] =
    React.useState<HospitalDetailData>(initialHospital);
  const [bedTypeFilter, setBedTypeFilter] = React.useState<string>("ALL");
  const [bookingTarget, setBookingTarget] =
    React.useState<BookingTarget | null>(null);

  const syncHospital = React.useCallback(async (): Promise<void> => {
    const res = await fetch(`/api/hospitals/${initialHospital.id}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { hospital?: HospitalDetailData };
    if (data.hospital) {
      setHospital(data.hospital);
    }
  }, [initialHospital.id]);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncHospital,
    intervalMs: 5000,
  });

  const [dateValue, setDateValue] = React.useState<string>(getDefaultDateString);
  const [slotValue, setSlotValue] = React.useState<string>("10:00");
  const [reason, setReason] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] =
    React.useState<PatientAppointmentItem | null>(null);

  const filteredBeds =
    bedTypeFilter === "ALL"
      ? hospital.beds
      : hospital.beds.filter((b) => b.type === bedTypeFilter);

  const availableBedCount = hospital.beds.reduce(
    (sum, b) => sum + b.availableCount,
    0
  );
  const totalBedCount = hospital.beds.reduce(
    (sum, b) => sum + b.totalCount,
    0
  );

  function openDoctorBooking(
    doctor: HospitalDetailData["doctors"][number]
  ): void {
    setError(null);
    setConfirmedBooking(null);
    setDateValue(getDefaultDateString());
    setSlotValue(doctor.availableSlots[0] ?? "10:00");
    setReason("");
    setNotes("");
    setBookingTarget({ kind: "DOCTOR", doctor });
  }

  function openBedBooking(bed: HospitalDetailData["beds"][number]): void {
    setError(null);
    setConfirmedBooking(null);
    setDateValue(getDefaultDateString());
    setSlotValue("09:00");
    setReason("");
    setNotes("");
    setBookingTarget({ kind: "BED", bed });
  }

  async function handleConfirmBooking(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    if (!bookingTarget) return;

    setError(null);
    setSubmitting(true);

    try {
      const scheduledIso = new Date(`${dateValue}T${slotValue}:00`).toISOString();
      const payload =
        bookingTarget.kind === "DOCTOR"
          ? {
              type: "DOCTOR",
              hospitalId: hospital.id,
              doctorId: bookingTarget.doctor.id,
              scheduledAt: scheduledIso,
              reason,
              notes,
            }
          : {
              type: "BED",
              hospitalId: hospital.id,
              bedId: bookingTarget.bed.id,
              scheduledAt: scheduledIso,
              reason,
              notes,
            };

      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        appointment?: PatientAppointmentItem;
        error?: string;
      };

      if (!res.ok || !data.appointment) {
        setError(data.error ?? "Unable to book appointment.");
        return;
      }

      setConfirmedBooking(data.appointment);
      router.refresh();
    } catch {
      setError("Network error while booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/patient"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-copy-muted hover:text-brand"
        >
          <ArrowLeft className="size-3.5" />
          Back to Nearby Connected Hospitals
        </Link>
        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
          label="Live Bed Availability"
        />
      </div>

      {/* Hospital Header Card */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-xl border border-state-success/30 bg-state-success/10 px-2.5 py-0.5 font-mono text-[11px] text-state-success">
                VERIFIED CONNECTED HOSPITAL
              </div>
              <CardTitle className="flex items-center gap-2 text-xl font-semibold text-copy-primary sm:text-2xl">
                <Building2 className="size-5 text-brand" />
                {hospital.name}
              </CardTitle>
              <CardDescription className="mt-1 text-xs text-copy-muted">
                {hospital.description}
              </CardDescription>
            </div>

            <div className="flex gap-2">
              <div className="rounded-xl border border-surface-border bg-elevated px-3.5 py-2 text-center">
                <p className="text-[10px] text-copy-muted">Doctors</p>
                <p className="font-mono text-base font-semibold text-copy-primary">
                  {hospital.doctors.length}
                </p>
              </div>
              <div className="rounded-xl border border-surface-border bg-elevated px-3.5 py-2 text-center">
                <p className="text-[10px] text-copy-muted">Available Beds</p>
                <p className="font-mono text-base font-semibold text-state-success">
                  {availableBedCount}/{totalBedCount}
                </p>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 px-6 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-copy-secondary">
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 text-brand" />
              {hospital.addressLine}, {hospital.area}, {hospital.city},{" "}
              {hospital.state} {hospital.postalCode}
            </span>
            <span className="flex items-center gap-1.5 font-mono">
              <Phone className="size-3.5 text-brand" />
              {hospital.phone}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hospital.specialties.map((spec) => (
              <span
                key={spec}
                className="rounded-lg border border-surface-border bg-elevated px-2.5 py-0.5 text-[11px] text-copy-secondary"
              >
                {spec}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Tabs: Doctors vs Hospital Beds */}
      <Tabs defaultValue="doctors" className="w-full space-y-4">
        <TabsList className="grid h-10 w-full max-w-md grid-cols-2 rounded-xl bg-surface p-1 border border-surface-border">
          <TabsTrigger value="doctors" className="rounded-lg text-xs font-medium">
            <Stethoscope className="size-3.5" />
            Book Doctor ({hospital.doctors.length})
          </TabsTrigger>
          <TabsTrigger value="beds" className="rounded-lg text-xs font-medium">
            <BedDouble className="size-3.5" />
            Book Bed ({availableBedCount} Open)
          </TabsTrigger>
        </TabsList>

        {/* DOCTORS TAB */}
        <TabsContent value="doctors">
          {hospital.doctors.length === 0 ? (
            <Card className="rounded-2xl border border-surface-border bg-surface py-10 text-center ring-0">
              <CardContent className="px-6 text-xs text-copy-muted">
                No doctors have registered at this hospital yet. You can still
                book an inpatient bed in the Hospital Beds tab.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {hospital.doctors.map((doctor) => (
                <Card
                  key={doctor.id}
                  className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
                >
                  <CardContent className="space-y-4 px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-copy-primary">
                          {doctor.name}
                        </h3>
                        <p className="text-xs font-medium text-brand">
                          {doctor.specialization}
                        </p>
                        <p className="mt-0.5 text-xs text-copy-muted">
                          {doctor.qualification}
                        </p>
                      </div>
                      <div className="rounded-xl border border-brand/30 bg-accent-dim px-3 py-1.5 text-right">
                        <p className="text-[10px] text-copy-muted">
                          Consultation
                        </p>
                        <p className="font-mono text-sm font-semibold text-brand">
                          ₹{doctor.consultationFee}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <p className="flex items-center gap-1.5 text-copy-muted">
                        <Calendar className="size-3.5 text-brand" />
                        Days: {doctor.availableDays.join(", ")}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Clock className="size-3.5 text-brand" />
                        {doctor.availableSlots.map((slot) => (
                          <span
                            key={slot}
                            className="rounded-lg border border-surface-border bg-elevated px-2 py-0.5 font-mono text-[11px] text-copy-secondary"
                          >
                            {slot}
                          </span>
                        ))}
                      </div>
                    </div>

                    <Button
                      type="button"
                      onClick={() => openDoctorBooking(doctor)}
                      className="h-9 w-full rounded-xl bg-brand text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                    >
                      Book Doctor Appointment
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* BEDS TAB */}
        <TabsContent value="beds" className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {BED_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setBedTypeFilter(type)}
                className={`rounded-xl border px-3 py-1 text-xs font-medium transition-colors ${
                  bedTypeFilter === type
                    ? "border-brand bg-accent-dim text-brand"
                    : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
                }`}
              >
                {type === "ALL" ? "All Bed Types" : type.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredBeds.map((bed) => {
              const isAvailable = bed.availableCount > 0;
              return (
                <Card
                  key={bed.id}
                  className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
                >
                  <CardContent className="space-y-3.5 px-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-copy-primary">
                          {bed.label}
                        </p>
                        <p className="text-xs text-copy-muted">
                          {bed.ward ?? bed.label} · {bed.totalCount} total beds
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          isAvailable
                            ? "border-state-success/30 bg-state-success/10 text-state-success"
                            : "border-state-warning/30 bg-state-warning/10 text-state-warning"
                        }`}
                      >
                        {isAvailable
                          ? `${bed.availableCount}/${bed.totalCount} OPEN`
                          : `FULL (0/${bed.totalCount})`}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between rounded-xl border border-surface-border bg-elevated px-3.5 py-2.5">
                      <span className="text-xs text-copy-muted">
                        Bed Tariff
                      </span>
                      <span className="font-mono text-base font-semibold text-brand">
                        ₹{bed.pricePerDay}
                        <span className="text-[11px] font-normal text-copy-muted">
                          /day
                        </span>
                      </span>
                    </div>

                    <Button
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => openBedBooking(bed)}
                      className="h-9 w-full rounded-xl bg-brand text-xs font-semibold text-primary-foreground hover:bg-brand/90 disabled:opacity-50"
                    >
                      {isAvailable
                        ? `Book ${bed.label}`
                        : `Currently Full (${bed.occupiedCount} Occupied)`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Booking Modal Dialog */}
      <Dialog
        open={bookingTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setBookingTarget(null);
            setConfirmedBooking(null);
            setError(null);
          }
        }}
      >
        <DialogContent className="rounded-3xl border border-surface-border bg-surface p-6 sm:max-w-md">
          {confirmedBooking ? (
            <div className="space-y-4">
              <DialogHeader>
                <div className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-xl border border-state-success/40 bg-state-success/10 px-3 py-1 text-xs font-medium text-state-success">
                  <CheckCircle2 className="size-4" />
                  Booking Request Sent
                </div>
                <DialogTitle className="text-lg font-semibold text-copy-primary">
                  Appointment Number Issued
                </DialogTitle>
                <DialogDescription className="text-xs text-copy-muted">
                  Your booking is now in{" "}
                  <strong className="text-copy-primary">{hospital.name}</strong>
                  &apos;s Receptionist queue for acceptance.
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-2xl border border-brand/30 bg-accent-dim p-4 text-center">
                <p className="text-[11px] text-copy-muted">
                  Your Appointment Number
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-brand">
                  {confirmedBooking.appointmentNumber}
                </p>
                <p className="mt-1 font-mono text-[11px] text-state-warning">
                  STATUS: {confirmedBooking.status}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBookingTarget(null)}
                  className="h-9 rounded-xl border-surface-border bg-elevated px-4 text-xs"
                >
                  Close
                </Button>
                <Link
                  href="/patient/appointments"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                >
                  View My Appointments
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          ) : bookingTarget ? (
            <form onSubmit={handleConfirmBooking} className="space-y-4">
              <DialogHeader>
                <DialogTitle className="text-base font-semibold text-copy-primary">
                  {bookingTarget.kind === "DOCTOR"
                    ? `Book ${bookingTarget.doctor.name}`
                    : `Book ${bookingTarget.bed.label}`}
                </DialogTitle>
                <DialogDescription className="text-xs text-copy-muted">
                  {bookingTarget.kind === "DOCTOR"
                    ? `${bookingTarget.doctor.specialization} · Consultation fee ₹${bookingTarget.doctor.consultationFee}`
                    : `${bookingTarget.bed.availableCount}/${bookingTarget.bed.totalCount} beds open · ₹${bookingTarget.bed.pricePerDay}/day`}
                </DialogDescription>
              </DialogHeader>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-state-error/40 bg-state-error/10 px-3 py-2 text-xs text-state-error"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="book-date"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Preferred Date
                  </label>
                  <Input
                    id="book-date"
                    type="date"
                    required
                    value={dateValue}
                    onChange={(e) => setDateValue(e.target.value)}
                    className="h-9 rounded-xl border-surface-border bg-elevated font-mono text-xs text-copy-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="book-slot"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    {bookingTarget.kind === "DOCTOR"
                      ? "Time Slot"
                      : "Check-in Time"}
                  </label>
                  {bookingTarget.kind === "DOCTOR" &&
                  bookingTarget.doctor.availableSlots.length > 0 ? (
                    <select
                      id="book-slot"
                      value={slotValue}
                      onChange={(e) => setSlotValue(e.target.value)}
                      className="h-9 w-full rounded-xl border border-surface-border bg-elevated px-2.5 font-mono text-xs text-copy-primary outline-none focus:border-brand"
                    >
                      {bookingTarget.doctor.availableSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      id="book-slot"
                      type="time"
                      required
                      value={slotValue}
                      onChange={(e) => setSlotValue(e.target.value)}
                      className="h-9 rounded-xl border-surface-border bg-elevated font-mono text-xs text-copy-primary"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="book-reason"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Reason / Symptoms
                </label>
                <Input
                  id="book-reason"
                  required
                  placeholder={
                    bookingTarget.kind === "DOCTOR"
                      ? "e.g. Chest discomfort / follow-up checkup"
                      : "e.g. Planned 2-day observation admission"
                  }
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="h-9 rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="book-notes"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Additional Notes (optional)
                </label>
                <Textarea
                  id="book-notes"
                  rows={2}
                  placeholder="Any allergies or special requests for front desk..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBookingTarget(null)}
                  className="h-9 rounded-xl border-surface-border bg-elevated px-4 text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-9 rounded-xl bg-brand px-5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Confirm Booking Request"
                  )}
                </Button>
              </div>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
