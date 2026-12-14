import * as React from "react";
import { PrescriptionWorkspace } from "@/components/doctor/prescription-workspace";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listDoctorAppointments } from "@/lib/services/doctor-appointments";
import { listDoctorPatients } from "@/lib/services/doctor-patients";
import { listDoctorPrescriptions } from "@/lib/services/doctor-prescriptions";

async function DoctorPrescriptionsContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ patientId?: string; appointmentId?: string }>;
}): Promise<React.JSX.Element> {
  const user = await requireRole("DOCTOR");

  if (!user.doctorProfileId || !user.hospitalId) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          No connected hospital doctor profile is linked to your account.
        </CardContent>
      </Card>
    );
  }

  const [searchParams, patients, appointmentData, prescriptions] =
    await Promise.all([
      searchParamsPromise,
      listDoctorPatients({
        doctorProfileId: user.doctorProfileId,
        doctorUserId: user.id,
        hospitalId: user.hospitalId,
      }),
      listDoctorAppointments({
        doctorProfileId: user.doctorProfileId,
        doctorUserId: user.id,
        hospitalId: user.hospitalId,
      }),
      listDoctorPrescriptions({
        doctorUserId: user.id,
        hospitalId: user.hospitalId,
      }),
    ]);

  return (
    <PrescriptionWorkspace
      initialPatients={patients}
      initialAppointments={appointmentData.appointments}
      initialPrescriptions={prescriptions}
      defaultPatientId={searchParams.patientId}
      defaultAppointmentId={searchParams.appointmentId}
    />
  );
}

export default function DoctorPrescriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string; appointmentId?: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorPrescriptionsContent searchParamsPromise={searchParams} />
    </React.Suspense>
  );
}
