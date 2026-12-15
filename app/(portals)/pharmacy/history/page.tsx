import * as React from "react";
import { DispenseHistory } from "@/components/pharmacy/dispense-history";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listPharmacyPrescriptions } from "@/lib/services/pharmacy-prescriptions";

async function PharmacyHistoryContent(): Promise<React.JSX.Element> {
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

  const { prescriptions } = await listPharmacyPrescriptions({
    hospitalId: user.hospitalId,
    view: "history",
  });

  return (
    <DispenseHistory
      initialPrescriptions={prescriptions}
      hospitalName={user.hospitalName ?? "Assigned Hospital"}
    />
  );
}

export default function PharmacyHistoryPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PharmacyHistoryContent />
    </React.Suspense>
  );
}
