import * as React from "react";
import { RecordUploadForm } from "@/components/receptionist/record-upload-form";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalPatients } from "@/lib/services/receptionist-patients";
import { listRecentHospitalUploads } from "@/lib/services/receptionist-records";

async function ReceptionistUploadContent(): Promise<React.JSX.Element> {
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

  const [patients, recent] = await Promise.all([
    listHospitalPatients(user.hospitalId),
    listRecentHospitalUploads(user.hospitalId),
  ]);

  return <RecordUploadForm patients={patients} initialRecent={recent} />;
}

export default function ReceptionistPrescriptionsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistUploadContent />
    </React.Suspense>
  );
}
