import * as React from "react";
import Link from "next/link";
import { Building2, Calendar, FileText, Pill } from "lucide-react";
import { HospitalDiscovery } from "@/components/patient/hospital-discovery";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/db";
import { HospitalApprovalStatus } from "@/lib/generated/prisma/client";

async function PatientKpiStrip(): Promise<React.JSX.Element> {
  const user = await requireRole("PATIENT");

  const [connectedHospitals, appointmentCount, reportCount, prescriptionCount] =
    await Promise.all([
      prisma.hospital.count({
        where: {
          isConnected: true,
          approvalStatus: HospitalApprovalStatus.APPROVED,
        },
      }),
      prisma.appointment.count({ where: { patientId: user.id } }),
      prisma.medicalReport.count({ where: { patientId: user.id } }),
      prisma.prescription.count({ where: { patientId: user.id } }),
    ]);

  const metrics = [
    {
      label: "Connected Hospitals",
      value: connectedHospitals,
      icon: Building2,
      href: "/patient",
    },
    {
      label: "My Appointments",
      value: appointmentCount,
      icon: Calendar,
      href: "/patient/appointments",
    },
    {
      label: "Medical Reports",
      value: reportCount,
      icon: FileText,
      href: "/patient/records",
    },
    {
      label: "Prescriptions",
      value: prescriptionCount,
      icon: Pill,
      href: "/patient/prescriptions",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((m) => {
        const Icon = m.icon;
        return (
          <Link key={m.label} href={m.href} className="group block">
            <Card className="rounded-2xl border border-surface-border bg-surface py-4 ring-0 transition-colors group-hover:border-brand/40">
              <CardHeader className="flex flex-row items-center justify-between px-5 pb-1">
                <CardTitle className="text-xs font-medium text-copy-muted">
                  {m.label}
                </CardTitle>
                <Icon className="size-4 text-brand" />
              </CardHeader>
              <CardContent className="px-5">
                <p className="font-mono text-xl font-semibold text-copy-primary">
                  {m.value}
                </p>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export default function PatientPortalPage(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <React.Suspense
        fallback={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-surface-border bg-surface"
              />
            ))}
          </div>
        }
      >
        <PatientKpiStrip />
      </React.Suspense>

      <HospitalDiscovery />
    </div>
  );
}
