import * as React from "react";
import { HospitalDiscovery } from "@/components/patient/hospital-discovery";
import { requireRole } from "@/lib/auth/guards";

async function PatientDiscoveryContent(): Promise<React.JSX.Element> {
  await requireRole("PATIENT");
  return <HospitalDiscovery />;
}

export default function PatientPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-12 w-64 animate-pulse rounded-2xl bg-white/40" />
          <div className="h-12 w-full animate-pulse rounded-full bg-white/50" />
          <div className="grid gap-6 md:grid-cols-2">
            <div className="glass-card h-60 animate-pulse" />
            <div className="glass-card h-60 animate-pulse" />
          </div>
        </div>
      }
    >
      <PatientDiscoveryContent />
    </React.Suspense>
  );
}
