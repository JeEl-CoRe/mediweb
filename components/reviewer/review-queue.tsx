"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Building2,
  CheckCircle2,
  FileBadge2,
  KeyRound,
  Loader2,
  MapPin,
  Maximize2,
  Phone,
  Trash2,
  UserRound,
  XCircle,
} from "lucide-react";
import { CopyCodeButton } from "@/components/layout/copy-code-button";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type {
  ReviewableHospitalItem,
  ReviewDecisionResult,
} from "@/lib/services/hospital-review";

interface ReviewQueueProps {
  initialHospitals: ReviewableHospitalItem[];
}

export function ReviewQueue({
  initialHospitals,
}: ReviewQueueProps): React.JSX.Element {
  const router = useRouter();
  const [hospitals, setHospitals] =
    React.useState<ReviewableHospitalItem[]>(initialHospitals);
  const [notesById, setNotesById] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [lastDecision, setLastDecision] =
    React.useState<ReviewDecisionResult | null>(null);
  const [zoomHospital, setZoomHospital] =
    React.useState<ReviewableHospitalItem | null>(null);

  const syncPendingHospitals = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/reviewer/hospitals?status=PENDING_REVIEW", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as {
      hospitals?: ReviewableHospitalItem[];
    };
    if (data.hospitals) {
      setHospitals(data.hospitals);
    }
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncPendingHospitals,
    intervalMs: 8000,
  });

  async function handleDecision(
    hospitalId: string,
    decision: "APPROVE" | "REJECT"
  ): Promise<void> {
    setError(null);
    setBusyId(hospitalId);

    try {
      const res = await fetch(`/api/reviewer/hospitals/${hospitalId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNotes: notesById[hospitalId] ?? "",
        }),
      });
      const data = (await res.json()) as ReviewDecisionResult & {
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to process decision.");
        return;
      }

      setLastDecision(data);
      setHospitals((prev) => prev.filter((h) => h.id !== hospitalId));
      router.refresh();
    } catch {
      setError("Network error while saving review decision.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-copy-muted">
          {hospitals.length} pending application(s) in queue
        </p>
        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {lastDecision && (
        <Card className="rounded-2xl border border-state-success/40 bg-surface py-5 ring-0">
          <CardHeader className="px-6 pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
                {lastDecision.approvalStatus === "APPROVED" ? (
                  <CheckCircle2 className="size-5 text-state-success" />
                ) : (
                  <XCircle className="size-5 text-state-error" />
                )}
                {lastDecision.hospitalName} — {lastDecision.approvalStatus}
              </CardTitle>
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-accent-dim px-2.5 py-1 font-mono text-[11px] text-brand">
                <Trash2 className="size-3" />
                License Photo Automatically Deleted from DB
              </span>
            </div>
          </CardHeader>
          {lastDecision.inviteCodes.length > 0 && (
            <CardContent className="space-y-3 px-6 pt-2">
              <p className="text-xs text-copy-muted">
                Hospital is now live in the 30 km network. Share these
                role-scoped staff invite codes with the verified hospital:
              </p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {lastDecision.inviteCodes.map((invite) => (
                  <div
                    key={invite.code}
                    className="flex items-center justify-between rounded-xl border border-surface-border bg-elevated px-3.5 py-2.5"
                  >
                    <div>
                      <p className="font-mono text-[10px] text-brand">
                        {invite.role}
                      </p>
                      <p className="font-mono text-xs font-semibold text-copy-primary">
                        {invite.code}
                      </p>
                    </div>
                    <CopyCodeButton code={invite.code} />
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {hospitals.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <CheckCircle2 className="mx-auto size-8 text-state-success" />
            <p className="text-base font-semibold text-copy-primary">
              No Pending Hospital Applications
            </p>
            <p className="text-xs text-copy-muted">
              All hospital license verification requests have been reviewed and
              their temporary license photos purged from PostgreSQL.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {hospitals.map((hospital) => {
            const isBusy = busyId === hospital.id;
            const licenseUrl = `/api/reviewer/hospitals/${hospital.id}/license`;

            return (
              <Card
                key={hospital.id}
                className="rounded-2xl border border-surface-border bg-surface py-6 ring-0"
              >
                <CardHeader className="px-6 pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span className="rounded-xl border border-state-warning/40 bg-state-warning/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-state-warning">
                          PENDING REVIEW
                        </span>
                        <span className="font-mono text-xs text-copy-muted">
                          REQ-{hospital.id.slice(-8).toUpperCase()}
                        </span>
                      </div>
                      <CardTitle className="flex items-center gap-2 text-lg font-semibold text-copy-primary">
                        <Building2 className="size-5 text-brand" />
                        {hospital.name}
                      </CardTitle>
                      <CardDescription className="mt-1 text-xs text-copy-muted">
                        {hospital.description ?? "No description provided."}
                      </CardDescription>
                    </div>

                    {hospital.licenseNumber && (
                      <div className="rounded-xl border border-surface-border bg-elevated px-3.5 py-2 text-right">
                        <p className="text-[10px] text-copy-muted">
                          License Number
                        </p>
                        <p className="font-mono text-xs font-semibold text-brand">
                          {hospital.licenseNumber}
                        </p>
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="grid gap-6 px-6 lg:grid-cols-12">
                  {/* Left: License Photo Inspection */}
                  <div className="space-y-2.5 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-copy-secondary">
                        <FileBadge2 className="size-3.5 text-brand" />
                        Uploaded License Photo
                      </span>
                      {hospital.licenseMeta && (
                        <span className="font-mono text-[10px] text-copy-muted">
                          {(hospital.licenseMeta.fileSize / 1024).toFixed(1)} KB
                        </span>
                      )}
                    </div>

                    {hospital.hasLicensePhoto ? (
                      <div className="group relative overflow-hidden rounded-2xl border border-surface-border bg-elevated">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={licenseUrl}
                          alt={`License document for ${hospital.name}`}
                          className="h-56 w-full object-contain bg-soft-ice/80 p-2"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomHospital(hospital)}
                          className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-surface/90 px-3 py-1.5 text-xs font-medium text-copy-primary backdrop-blur hover:border-brand hover:text-brand"
                        >
                          <Maximize2 className="size-3.5" />
                          Inspect Full Size
                        </button>
                      </div>
                    ) : (
                      <div className="flex h-44 items-center justify-center rounded-2xl border border-surface-border bg-elevated text-xs text-copy-muted">
                        License photo unavailable
                      </div>
                    )}

                    <p className="text-[11px] text-copy-muted">
                      Photo is automatically hard-deleted from PostgreSQL as
                      soon as you click Approve or Reject.
                    </p>
                  </div>

                  {/* Right: Details + Decision Controls */}
                  <div className="space-y-4 lg:col-span-7">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-surface-border bg-elevated p-3.5 text-xs">
                        <p className="mb-1 flex items-center gap-1.5 font-medium text-copy-secondary">
                          <UserRound className="size-3.5 text-brand" />
                          Applicant / Lead Doctor
                        </p>
                        <p className="font-medium text-copy-primary">
                          {hospital.submittedByName ?? "Not specified"}
                        </p>
                        <p className="font-mono text-[11px] text-copy-muted">
                          {hospital.submittedByEmail ?? hospital.email ?? "—"}
                        </p>
                        <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-copy-muted">
                          <Phone className="size-3" />
                          {hospital.phone}
                        </p>
                      </div>

                      <div className="rounded-xl border border-surface-border bg-elevated p-3.5 text-xs">
                        <p className="mb-1 flex items-center gap-1.5 font-medium text-copy-secondary">
                          <MapPin className="size-3.5 text-brand" />
                          Hospital Location
                        </p>
                        <p className="text-copy-primary">
                          {hospital.addressLine}
                        </p>
                        <p className="text-copy-muted">
                          {hospital.area}, {hospital.city}, {hospital.state}{" "}
                          {hospital.postalCode}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-copy-muted">
                          {hospital.latitude}, {hospital.longitude}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {hospital.specialties.map((spec) => (
                        <span
                          key={spec}
                          className="rounded-lg border border-surface-border bg-elevated px-2.5 py-1 text-[11px] text-copy-secondary"
                        >
                          {spec}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-accent-dim px-2.5 py-1 font-mono text-[11px] text-brand">
                        <BedDouble className="size-3" />
                        {hospital.beds.reduce((sum, b) => sum + b.totalCount, 0)}{" "}
                        beds across {hospital.beds.length} categories
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={`notes-${hospital.id}`}
                        className="text-xs font-medium text-copy-secondary"
                      >
                        Reviewer Notes (optional for approve, recommended for
                        reject)
                      </label>
                      <Textarea
                        id={`notes-${hospital.id}`}
                        rows={2}
                        placeholder="License number verified against state registry..."
                        value={notesById[hospital.id] ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [hospital.id]: e.target.value,
                          }))
                        }
                        className="rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={isBusy}
                        onClick={() => handleDecision(hospital.id, "REJECT")}
                        className="h-10 rounded-xl px-4 text-xs font-semibold"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <XCircle className="size-3.5" />
                        )}
                        Reject &amp; Delete Photo
                      </Button>

                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(hospital.id, "APPROVE")}
                        className="h-10 rounded-xl bg-brand px-5 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="size-3.5" />
                        )}
                        Approve Hospital &amp; Delete Photo
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Full-Size License Photo Inspection Dialog */}
      <Dialog
        open={zoomHospital !== null}
        onOpenChange={(open) => {
          if (!open) setZoomHospital(null);
        }}
      >
        <DialogContent className="rounded-3xl border border-surface-border bg-surface p-6 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-copy-primary">
              License Document — {zoomHospital?.name}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs text-copy-muted">
              License No: {zoomHospital?.licenseNumber ?? "—"} · Applicant:{" "}
              {zoomHospital?.submittedByName ?? "—"}
            </DialogDescription>
          </DialogHeader>
          {zoomHospital && (
            <div className="overflow-hidden rounded-2xl border border-surface-border bg-soft-ice p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/reviewer/hospitals/${zoomHospital.id}/license`}
                alt={`Full size license for ${zoomHospital.name}`}
                className="max-h-[70vh] w-full object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
