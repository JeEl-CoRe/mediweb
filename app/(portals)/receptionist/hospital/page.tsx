import * as React from "react";
import { BedDouble, Building2, KeyRound, MapPin, Phone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CopyCodeButton } from "@/components/layout/copy-code-button";
import { AutoRefreshSync } from "@/components/layout/live-sync-badge";
import { computeAvailableBedCount, getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

async function ReceptionistHospitalContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  if (!user.hospitalId) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          No hospital is linked to your staff account.
        </CardContent>
      </Card>
    );
  }

  const hospital = await prisma.hospital.findUnique({
    where: { id: user.hospitalId },
    include: {
      inviteCodes: { orderBy: { role: "asc" } },
      beds: { orderBy: [{ type: "asc" }, { bedNumber: "asc" }] },
    },
  });

  if (!hospital) {
    return (
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardContent className="px-6 text-sm text-copy-muted">
          Hospital record not found.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <AutoRefreshSync intervalMs={10000} />
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-copy-primary">
              <Building2 className="size-5 text-brand" />
              {hospital.name}
            </CardTitle>
            <span className="rounded-xl border border-state-success/30 bg-state-success/10 px-2.5 py-1 font-mono text-[11px] text-state-success">
              {hospital.isConnected ? "CONNECTED (30 KM INDEXED)" : "OFFLINE"}
            </span>
          </div>
          <CardDescription className="text-xs text-copy-muted">
            {hospital.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 px-6 sm:grid-cols-2">
          <div className="rounded-xl border border-surface-border bg-elevated p-4 text-xs">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-copy-secondary">
              <MapPin className="size-3.5 text-brand" />
              Registered Address &amp; Coordinates
            </p>
            <p className="text-copy-primary">{hospital.addressLine}</p>
            <p className="text-copy-muted">
              {hospital.area}, {hospital.city}, {hospital.state}{" "}
              {hospital.postalCode}
            </p>
            <p className="mt-2 font-mono text-[11px] text-copy-muted">
              lat: {hospital.latitude} · lng: {hospital.longitude}
            </p>
          </div>

          <div className="rounded-xl border border-surface-border bg-elevated p-4 text-xs">
            <p className="mb-1.5 flex items-center gap-1.5 font-medium text-copy-secondary">
              <Phone className="size-3.5 text-brand" />
              Contact &amp; Specialties
            </p>
            <p className="font-mono text-copy-primary">{hospital.phone}</p>
            {hospital.email && (
              <p className="text-copy-muted">{hospital.email}</p>
            )}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {hospital.specialties.map((spec) => (
                <span
                  key={spec}
                  className="rounded-lg border border-surface-border bg-surface px-2 py-0.5 text-[11px] text-copy-secondary"
                >
                  {spec}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <KeyRound className="size-4 text-brand" />
            Role-Scoped Staff Invite Codes
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Provide these codes to verified Doctors, Receptionists, and
            Pharmacists joining {hospital.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 px-6 sm:grid-cols-3">
          {hospital.inviteCodes.map((invite) => (
            <div
              key={invite.id}
              className="flex flex-col justify-between gap-2.5 rounded-xl border border-surface-border bg-elevated p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-medium text-brand">
                  {invite.role}
                </span>
                <span className="font-mono text-[10px] text-copy-muted">
                  {invite.usedCount}/{invite.maxUses} used
                </span>
              </div>
              <p className="font-mono text-sm font-semibold text-copy-primary">
                {invite.code}
              </p>
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] ${
                    invite.isActive ? "text-state-success" : "text-state-error"
                  }`}
                >
                  {invite.isActive ? "Active" : "Disabled"}
                </span>
                <CopyCodeButton code={invite.code} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <BedDouble className="size-4 text-brand" />
            Bed Inventory (
            {hospital.beds.reduce((sum, b) => sum + computeAvailableBedCount(b), 0)}
            /{hospital.beds.reduce((sum, b) => sum + b.totalCount, 0)} available)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2.5 px-6 sm:grid-cols-2 lg:grid-cols-3">
          {hospital.beds
            .filter((bed) => bed.totalCount > 0)
            .map((bed) => {
              const available = computeAvailableBedCount(bed);
              return (
                <div
                  key={bed.id}
                  className="flex items-center justify-between rounded-xl border border-surface-border bg-elevated px-3.5 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-copy-primary">
                      {getBedCategoryLabel(bed.type)}
                    </p>
                    <p className="text-[11px] text-copy-muted">
                      {bed.ward ?? "Standard"} · {bed.occupiedCount} occupied
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-brand">
                      ₹{bed.pricePerDay}/day
                    </p>
                    <p
                      className={`font-mono text-[10px] ${
                        available > 0 ? "text-state-success" : "text-state-warning"
                      }`}
                    >
                      {available}/{bed.totalCount} OPEN
                    </p>
                  </div>
                </div>
              );
            })}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReceptionistHospitalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistHospitalContent />
    </React.Suspense>
  );
}
