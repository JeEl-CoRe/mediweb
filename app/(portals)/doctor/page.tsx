import * as React from "react";
import { ConsultationQueue } from "@/components/doctor/consultation-queue";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listDoctorAppointments } from "@/lib/services/doctor-appointments";

async function DoctorDashboardContent(): Promise<React.JSX.Element> {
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

  const { appointments, summary } = await listDoctorAppointments({
    doctorProfileId: user.doctorProfileId,
    doctorUserId: user.id,
    hospitalId: user.hospitalId,
  });

  const todayIsoDate = new Date().toISOString().slice(0, 10);

  return (
    <ConsultationQueue
      initialAppointments={appointments}
      initialSummary={summary}
      doctorName={user.name}
      hospitalName={user.hospitalName ?? "Assigned Hospital"}
      todayIsoDate={todayIsoDate}
    />
  );
}

export default function DoctorPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorDashboardContent />
    </React.Suspense>
  );
}
