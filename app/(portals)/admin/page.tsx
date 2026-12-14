import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  FileBadge2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AutoRefreshSync } from "@/components/layout/live-sync-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

async function AdminDashboardContent(): Promise<React.JSX.Element> {
  await requireRole("ADMIN");

  const [
    totalUsers,
    pendingHospitals,
    approvedHospitals,
    storedLicensePhotos,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.hospital.count({
      where: { approvalStatus: HospitalApprovalStatus.PENDING_REVIEW },
    }),
    prisma.hospital.count({
      where: { approvalStatus: HospitalApprovalStatus.APPROVED },
    }),
    prisma.hospitalLicenseDocument.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const metrics = [
    {
      label: "Pending Hospitals",
      value: pendingHospitals,
      hint: "Awaiting manual review",
      icon: Clock,
    },
    {
      label: "Approved Hospitals",
      value: approvedHospitals,
      hint: "Active in 30 km network",
      icon: Building2,
    },
    {
      label: "Stored License Photos",
      value: storedLicensePhotos,
      hint: "Auto-deleted on decision",
      icon: FileBadge2,
    },
    {
      label: "Total Accounts",
      value: totalUsers,
      hint: "Across all isolated roles",
      icon: Users,
    },
  ];

  return (
    <div className="space-y-6">
      <AutoRefreshSync intervalMs={10000} />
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

      <div className="flex items-center justify-between rounded-2xl border border-surface-border bg-surface px-6 py-4">
        <div>
          <p className="text-sm font-semibold text-copy-primary">
            Hospital Verification Queue
          </p>
          <p className="text-xs text-copy-muted">
            {pendingHospitals} application(s) waiting · {storedLicensePhotos}{" "}
            ephemeral license photo(s) currently in PostgreSQL.
          </p>
        </div>
        <Link
          href="/admin/reviews"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
        >
          Open Reviews
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <ShieldCheck className="size-4 text-brand" />
            Recent Security Audit Log
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 px-6">
          {recentLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-surface-border bg-elevated px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                  {log.actorRole}
                </span>
                <span className="font-mono font-medium text-copy-primary">
                  {log.action}
                </span>
                <span className="text-copy-muted">by {log.actor.name}</span>
              </div>
              <span className="font-mono text-[10px] text-copy-faint">
                {log.createdAt.toISOString().replace("T", " ").slice(0, 19)} UTC
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <AdminDashboardContent />
    </React.Suspense>
  );
}
