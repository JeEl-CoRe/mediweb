import * as React from "react";
import { HospitalDiscovery } from "@/components/patient/hospital-discovery";
import { requireRole } from "@/lib/auth/guards";

async function PatientWelcomeHeader(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <section>
      <h1 className="editorial-display text-balance">
        Welcome back,{" "}
        <span className="italic text-[#00685F]">{firstName}.</span>
      </h1>
    </section>
  );
}

export default function PatientPortalPage(): React.JSX.Element {
  return (
    <div className="space-y-8">
      <React.Suspense
        fallback={
          <div className="h-12 w-72 animate-pulse rounded-2xl bg-white/40" />
        }
      >
        <PatientWelcomeHeader />
      </React.Suspense>

      <HospitalDiscovery />
    </div>
  );
}
