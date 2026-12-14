import * as React from "react";
import { notFound } from "next/navigation";
import { HospitalDetailClient } from "@/components/patient/hospital-detail-client";
import { requireRole } from "@/lib/auth/guards";
import { getApprovedHospitalDetail } from "@/lib/services/patient-discovery";

async function HospitalDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  await requireRole("PATIENT");
  const { id } = await paramsPromise;
  const hospital = await getApprovedHospitalDetail(id);

  if (!hospital) {
    notFound();
  }

  return <HospitalDetailClient hospital={hospital} />;
}

export default function PatientHospitalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-80 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <HospitalDetailContent paramsPromise={params} />
    </React.Suspense>
  );
}
