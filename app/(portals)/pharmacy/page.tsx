import * as React from "react";
import { DispenseQueue } from "@/components/pharmacy/dispense-queue";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listPharmacyPrescriptions } from "@/lib/services/pharmacy-prescriptions";

async function PharmacyDashboardContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PHARMACY");

  if (!user.hospitalId) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          No connected hospital is linked to your pharmacy account.
        </CardContent>
      </Card>
    );
  }

  const { prescriptions, summary } = await listPharmacyPrescriptions({
    hospitalId: user.hospitalId,
    view: "queue",
  });

  return (
    <DispenseQueue
      initialPrescriptions={prescriptions}
      initialSummary={summary}
      hospitalName={user.hospitalName ?? "Assigned Hospital"}
      pharmacistName={user.name}
    />
  );
}

export default function PharmacyPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PharmacyDashboardContent />
    </React.Suspense>
  );
}
