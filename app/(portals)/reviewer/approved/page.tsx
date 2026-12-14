import * as React from "react";
import { Building2, KeyRound, MapPin } from "lucide-react";
import { CopyCodeButton } from "@/components/layout/copy-code-button";
import { AutoRefreshSync } from "@/components/layout/live-sync-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { listHospitalsForReview } from "@/lib/services/hospital-review";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

async function ApprovedHospitalsContent(): Promise<React.JSX.Element> {
  await requireRole("REVIEWER");
  const approved = await listHospitalsForReview(
    HospitalApprovalStatus.APPROVED
  );

  return (
    <div className="space-y-4">
      <AutoRefreshSync intervalMs={10000} />
      {approved.map((hospital) => (
        <Card
          key={hospital.id}
          className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
        >
          <CardHeader className="px-6 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
                <Building2 className="size-4 text-brand" />
                {hospital.name}
              </CardTitle>
              <span className="rounded-xl border border-state-success/30 bg-state-success/10 px-2.5 py-0.5 font-mono text-[11px] text-state-success">
                APPROVED · LICENSE PURGED
              </span>
            </div>
            <CardDescription className="flex items-center gap-1.5 text-xs text-copy-muted">
              <MapPin className="size-3.5 text-brand" />
              {hospital.area}, {hospital.city}, {hospital.state}{" "}
              {hospital.postalCode}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6">
            {hospital.inviteCodes.length > 0 ? (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-medium text-copy-secondary">
                  <KeyRound className="size-3.5 text-brand" />
                  Staff Invite Codes
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {hospital.inviteCodes.map((invite) => (
                    <div
                      key={invite.id}
                      className="flex items-center justify-between rounded-xl border border-surface-border bg-elevated px-3 py-2"
                    >
                      <div>
                        <p className="font-mono text-[10px] text-brand">
                          {invite.role} ({invite.usedCount}/{invite.maxUses})
                        </p>
                        <p className="font-mono text-xs font-semibold text-copy-primary">
                          {invite.code}
                        </p>
                      </div>
                      <CopyCodeButton code={invite.code} />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-copy-muted">
                No invite codes attached.
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function ReviewerApprovedPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ApprovedHospitalsContent />
    </React.Suspense>
  );
}
