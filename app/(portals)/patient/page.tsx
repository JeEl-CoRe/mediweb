import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calendar,
  FileText,
  MapPin,
  Pill,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

async function PatientDashboardContent(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");

  const [connectedHospitals, appointmentCount, reportCount, prescriptionCount] =
    await Promise.all([
      prisma.hospital.count({ where: { isConnected: true } }),
      prisma.appointment.count({ where: { patientId: user.id } }),
      prisma.medicalReport.count({ where: { patientId: user.id } }),
      prisma.prescription.count({ where: { patientId: user.id } }),
    ]);

  const metrics = [
    {
      label: "Connected Hospitals",
      value: connectedHospitals,
      hint: "Indexed for 30 km area search",
      icon: Building2,
      href: "/patient",
    },
    {
      label: "My Appointments",
      value: appointmentCount,
      hint: "Doctor & hospital bed bookings",
      icon: Calendar,
      href: "/patient/appointments",
    },
    {
      label: "Medical Reports",
      value: reportCount,
      hint: "Lab results & uploaded records",
      icon: FileText,
      href: "/patient/records",
    },
    {
      label: "Prescriptions",
      value: prescriptionCount,
      hint: "Synced with hospital pharmacy",
      icon: Pill,
      href: "/patient/prescriptions",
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
            <MapPin className="size-3.5" />
            30 km Nearby Hospital Discovery (Phase 5 Next)
          </div>
          <CardTitle className="text-lg font-semibold text-copy-primary">
            Welcome back, {user.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 text-xs text-copy-muted">
          <p className="max-w-2xl leading-relaxed">
            Your Patient workspace is locked exclusively to your account. Next
            up in Phase 5, this home screen unlocks live 30 km area &amp; GPS
            hospital search, per-day bed pricing, and one-click doctor &amp; bed
            booking across all {connectedHospitals} connected hospitals.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/patient/appointments"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              My Appointments <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/patient/records"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              Medical Reports <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/patient/prescriptions"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              Prescriptions <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PatientPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <PatientDashboardContent />
    </React.Suspense>
  );
}
