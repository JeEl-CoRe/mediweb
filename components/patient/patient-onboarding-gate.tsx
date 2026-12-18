"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

interface PatientOnboardingGateProps {
  isProfileComplete: boolean;
  children: React.ReactNode;
}

/**
 * Prompts first-time patients whose About Me details (Name, Email, Phone, Age, Gender)
 * are not yet filled to complete `/patient/profile` before browsing the rest of the portal.
 */
export const PATIENT_PROFILE_COMPLETED_EVENT =
  "mediweb:patient-profile-completed";

export function PatientOnboardingGate({
  isProfileComplete,
  children,
}: PatientOnboardingGateProps): React.JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const [completedLocally, setCompletedLocally] = React.useState(false);

  React.useEffect(() => {
    function handleCompleted(): void {
      setCompletedLocally(true);
    }
    window.addEventListener(PATIENT_PROFILE_COMPLETED_EVENT, handleCompleted);
    return () =>
      window.removeEventListener(
        PATIENT_PROFILE_COMPLETED_EVENT,
        handleCompleted
      );
  }, []);

  const effectivelyComplete = isProfileComplete || completedLocally;
  const isOnProfilePage = pathname === "/patient/profile";
  const needsOnboarding = !effectivelyComplete && !isOnProfilePage;

  React.useEffect(() => {
    if (needsOnboarding) {
      router.replace("/patient/profile?setup=1");
    }
  }, [needsOnboarding, router]);

  if (needsOnboarding) {
    return (
      <div className="glass-card flex flex-col items-center gap-2 px-6 py-16 text-center">
        <p className="font-sans text-base font-extrabold text-[#0F172A]">
          Opening Your About Me Setup...
        </p>
        <p className="text-sm text-[#475569]">
          Please complete your Name, Phone, Age, and Gender to continue.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
