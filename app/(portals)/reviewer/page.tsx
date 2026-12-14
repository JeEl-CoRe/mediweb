import * as React from "react";
import { ReviewQueue } from "@/components/reviewer/review-queue";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalsForReview } from "@/lib/services/hospital-review";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

async function ReviewerQueueContent(): Promise<React.JSX.Element> {
  await requireRole("REVIEWER");
  const pendingHospitals = await listHospitalsForReview(
    HospitalApprovalStatus.PENDING_REVIEW
  );
  return <ReviewQueue initialHospitals={pendingHospitals} />;
}

export default function ReviewerPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReviewerQueueContent />
    </React.Suspense>
  );
}
