import * as React from "react";
import { BedPricingManager } from "@/components/receptionist/bed-pricing-manager";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalBeds } from "@/lib/services/receptionist-beds";

async function ReceptionistBedsContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");

  if (!user.hospitalId) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          No connected hospital is linked to your receptionist account.
        </CardContent>
      </Card>
    );
  }

  const beds = await listHospitalBeds(user.hospitalId);
  return (
    <BedPricingManager
      hospitalName={user.hospitalName ?? "Your Hospital"}
      initialBeds={beds}
    />
  );
}

export default function ReceptionistBedsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistBedsContent />
    </React.Suspense>
  );
}
