import * as React from "react";
import { PatientsDirectory } from "@/components/receptionist/patients-directory";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalPatients } from "@/lib/services/receptionist-patients";

async function ReceptionistPatientsContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  if (!user.hospitalId) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          No hospital is linked to your receptionist account.
        </CardContent>
      </Card>
    );
  }

  const patients = await listHospitalPatients(user.hospitalId);
  return <PatientsDirectory initialPatients={patients} />;
}

export default function ReceptionistPatientsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistPatientsContent />
    </React.Suspense>
  );
}
