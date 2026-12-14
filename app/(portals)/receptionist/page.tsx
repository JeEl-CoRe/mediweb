import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  ClipboardList,
  Clock,
  KeyRound,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { AppointmentStatus, BedStatus } from "@/lib/generated/prisma/client";

async function ReceptionistDashboardContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  const hospitalId = user.hospitalId ?? "__none__";

  const [pendingCount, acceptedCount, availableBeds, activeCodes] =
    await Promise.all([
      prisma.appointment.count({
        where: { hospitalId, status: AppointmentStatus.PENDING },
      }),
      prisma.appointment.count({
        where: { hospitalId, status: AppointmentStatus.ACCEPTED },
      }),
      prisma.bed.count({
        where: { hospitalId, status: BedStatus.AVAILABLE },
      }),
      prisma.hospitalInviteCode.count({
        where: { hospitalId, isActive: true },
      }),
    ]);

  const metrics = [
    {
      label: "Pending Requests",
      value: pendingCount,
      hint: "Awaiting accept / reject triage",
      icon: Clock,
      href: "/receptionist",
    },
    {
      label: "Accepted Bookings",
      value: acceptedCount,
      hint: "Synced to Patient & Doctor",
      icon: ClipboardList,
      href: "/receptionist",
    },
    {
      label: "Available Beds",
      value: availableBeds,
      hint: "Ready for inpatient booking",
      icon: BedDouble,
      href: "/receptionist/beds",
    },
    {
      label: "Active Invite Codes",
      value: activeCodes,
      hint: "Role-scoped staff onboarding",
      icon: KeyRound,
      href: "/receptionist/hospital",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} href={m.href} className="group block">
              <Card className="h-full rounded-2xl border border-surface-border bg-surface py-5 ring-0 transition-colors group-hover:border-brand/40">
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
            </Link>
          );
        })}
      </div>

      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-2">
          <div className="mb-1 inline-flex w-fit items-center gap-1.5 rounded-xl border border-brand/30 bg-accent-dim px-2.5 py-1 text-[11px] font-medium text-brand">
            <Building2 className="size-3.5" />
            {user.hospitalName ?? "Assigned Hospital"}
          </div>
          <CardTitle className="text-lg font-semibold text-copy-primary">
            Front Desk Operations — {user.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 text-xs text-copy-muted">
          <p className="max-w-2xl leading-relaxed">
            All queues, patient records, and invite codes are strictly scoped to{" "}
            <span className="font-medium text-copy-primary">
              {user.hospitalName}
            </span>
            . You can already inspect your connected hospital profile, bed
            pricing, and staff invite codes live today.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/receptionist/beds"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 font-semibold text-primary-foreground hover:bg-brand/90"
            >
              Manage Bed Pricing &amp; Availability
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/receptionist/hospital"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              Hospital &amp; Staff Invite Codes
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/receptionist/patients"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              Patients <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/receptionist/prescriptions"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              Upload Records <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ReceptionistPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <ReceptionistDashboardContent />
    </React.Suspense>
  );
}
