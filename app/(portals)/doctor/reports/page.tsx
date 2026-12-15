import * as React from "react";
import { ReportsWorkspace } from "@/components/doctor/reports-workspace";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listDoctorPatients } from "@/lib/services/doctor-patients";
import { listDoctorReports } from "@/lib/services/doctor-reports";

async function DoctorReportsContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ patientId?: string }>;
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

  const [searchParams, patients, reports] = await Promise.all([
    searchParamsPromise,
    listDoctorPatients({
      doctorProfileId: user.doctorProfileId,
      doctorUserId: user.id,
      hospitalId: user.hospitalId,
    }),
    listDoctorReports({
      doctorUserId: user.id,
      hospitalId: user.hospitalId,
    }),
  ]);

  return (
    <ReportsWorkspace
      initialPatients={patients}
      initialReports={reports}
      defaultPatientId={searchParams.patientId}
    />
  );
}

export default function DoctorReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorReportsContent searchParamsPromise={searchParams} />
    </React.Suspense>
  );
}
