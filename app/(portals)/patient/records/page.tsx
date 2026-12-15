import * as React from "react";
import { RecordsList } from "@/components/patient/records-list";
import { requireRole } from "@/lib/auth/guards";
import { listPatientMedicalReports } from "@/lib/services/patient-records";

async function PatientRecordsContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");
  const reports = await listPatientMedicalReports(user.id);
  return <RecordsList initialReports={reports} />;
}

export default function PatientRecordsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PatientRecordsContent />
    </React.Suspense>
  );
}
