import * as React from "react";
import { notFound } from "next/navigation";
import { MyselfProfile } from "@/components/patient/myself-profile";
import { requireRole } from "@/lib/auth/guards";
import { getPatientAboutMeProfile } from "@/lib/services/patient-profile";

async function PatientProfileContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ setup?: string }>;
}): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");
  const [profile, searchParams] = await Promise.all([
    getPatientAboutMeProfile(user.id),
    searchParamsPromise,
  ]);

  if (!profile) {
    notFound();
  }

  return (
    <MyselfProfile
      initialProfile={profile}
      isSetupFlow={searchParams.setup === "1"}
    />
  );
}

export default function PatientProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-24 animate-pulse rounded-2xl bg-white/45" />
          <div className="glass-card h-72 animate-pulse" />
        </div>
      }
    >
      <PatientProfileContent searchParamsPromise={searchParams} />
    </React.Suspense>
  );
}
