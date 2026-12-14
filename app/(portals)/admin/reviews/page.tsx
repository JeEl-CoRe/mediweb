import * as React from "react";
import { ReviewQueue } from "@/components/reviewer/review-queue";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalsForReview } from "@/lib/services/hospital-review";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

async function AdminReviewsContent(): Promise<React.JSX.Element> {
  await requireRole("ADMIN");
  const pendingHospitals = await listHospitalsForReview(
    HospitalApprovalStatus.PENDING_REVIEW
  );
  return <ReviewQueue initialHospitals={pendingHospitals} />;
}

export default function AdminReviewsPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <AdminReviewsContent />
    </React.Suspense>
  );
}
