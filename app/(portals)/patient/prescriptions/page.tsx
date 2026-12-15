import * as React from "react";
import { PrescriptionsList } from "@/components/patient/prescriptions-list";
import { requireRole } from "@/lib/auth/guards";
import { listPatientPrescriptions } from "@/lib/services/patient-records";

async function PatientPrescriptionsContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");
  const prescriptions = await listPatientPrescriptions(user.id);
  return <PrescriptionsList initialPrescriptions={prescriptions} />;
}

export default function PatientPrescriptionsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PatientPrescriptionsContent />
    </React.Suspense>
  );
}
