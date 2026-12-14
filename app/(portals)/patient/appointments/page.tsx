import * as React from "react";
import { AppointmentsList } from "@/components/patient/appointments-list";
import { requireRole } from "@/lib/auth/guards";
import { listPatientAppointments } from "@/lib/services/patient-appointments";

async function PatientAppointmentsContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");
  const appointments = await listPatientAppointments(user.id);
  return <AppointmentsList initialAppointments={appointments} />;
}

export default function PatientAppointmentsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PatientAppointmentsContent />
    </React.Suspense>
  );
}
