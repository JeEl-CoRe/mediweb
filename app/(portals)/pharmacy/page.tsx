import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Pill,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { PrescriptionStatus } from "@/lib/generated/prisma/client";

async function PharmacyDashboardContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PHARMACY");
  const hospitalId = user.hospitalId ?? "__none__";

  const [pendingRx, partialRx, dispensedRx, pendingItems] = await Promise.all([
    prisma.prescription.count({
      where: { hospitalId, status: PrescriptionStatus.PENDING_DISPENSE },
    }),
    prisma.prescription.count({
      where: { hospitalId, status: PrescriptionStatus.PARTIALLY_DISPENSED },
    }),
    prisma.prescription.count({
      where: { hospitalId, status: PrescriptionStatus.DISPENSED },
    }),
    prisma.prescriptionItem.count({
      where: { isDispensed: false, prescription: { hospitalId } },
    }),
  ]);

  const metrics = [
    {
      label: "Pending Orders",
      value: pendingRx,
      hint: "Sent by hospital doctors",
      icon: Clock,
    },
    {
      label: "Partially Dispensed",
      value: partialRx,
      hint: "Orders in progress",
      icon: Pill,
    },
    {
      label: "Medicines To Dispense",
      value: pendingItems,
      hint: "Unfulfilled line items",
      icon: Pill,
    },
    {
      label: "Completed Orders",
      value: dispensedRx,
      hint: "Fulfilled & synced",
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Card
              key={m.label}
              className="rounded-2xl border border-surface-border bg-surface py-5 ring-0"
            >
              <CardHeader className="flex flex-row items-center justify-between px-5 pb-2">
                <CardTitle className="text-xs font-medium text-copy-muted">
                  {m.label}
                </CardTitle>
                <Icon className="size-4 text-brand" />
              </CardHeader>
              <CardContent className="px-5">
                <p className="font-mono text-2xl font-semibold text-copy-primary">
                  {m.value}
                </p>
                <p className="mt-1 text-xs text-copy-muted">{m.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-2">
          <CardTitle className="text-lg font-semibold text-copy-primary">
            Pharmacy Dispensary — {user.hospitalName ?? "Assigned Hospital"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 text-xs text-copy-muted">
          <p className="max-w-2xl leading-relaxed">
            Strictly scoped to prescriptions issued at{" "}
            <span className="font-medium text-copy-primary">
              {user.hospitalName}
            </span>
            . Currently {pendingRx} prescription(s) with {pendingItems}{" "}
            medicine item(s) are queued for dispensing.
          </p>
          <Link
            href="/pharmacy/history"
            className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
          >
            Dispense History <ArrowRight className="size-3.5" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PharmacyPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PharmacyDashboardContent />
    </React.Suspense>
  );
}
