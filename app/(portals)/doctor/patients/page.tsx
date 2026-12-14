import * as React from "react";
import { DoctorPatientsDirectory } from "@/components/doctor/patients-directory";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listDoctorPatients } from "@/lib/services/doctor-patients";

async function DoctorPatientsContent(): Promise<React.JSX.Element> {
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

  const patients = await listDoctorPatients({
    doctorProfileId: user.doctorProfileId,
    doctorUserId: user.id,
    hospitalId: user.hospitalId,
  });

  return <DoctorPatientsDirectory initialPatients={patients} />;
}

export default function DoctorPatientsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorPatientsContent />
    </React.Suspense>
  );
}
