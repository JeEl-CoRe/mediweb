import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  Pill,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { AppointmentStatus } from "@/lib/generated/prisma/client";

async function DoctorDashboardContent(): Promise<React.JSX.Element> {
  const user = await requireRole("DOCTOR");
  const doctorId = user.doctorProfileId ?? "__none__";

  const [acceptedCount, completedCount, distinctPatients, issuedPrescriptions] =
    await Promise.all([
      prisma.appointment.count({
        where: { doctorId, status: AppointmentStatus.ACCEPTED },
      }),
      prisma.appointment.count({
        where: { doctorId, status: AppointmentStatus.COMPLETED },
      }),
      prisma.appointment.findMany({
        where: { doctorId },
        select: { patientId: true },
        distinct: ["patientId"],
      }),
      prisma.prescription.count({
        where: { prescribedById: user.id },
      }),
    ]);

  const metrics = [
    {
      label: "Accepted Appointments",
      value: acceptedCount,
      hint: "Ready for consultation",
      icon: CalendarCheck2,
    },
    {
      label: "Completed Visits",
      value: completedCount,
      hint: "Past consultations logged",
      icon: Clock,
    },
    {
      label: "Assigned Patients",
      value: distinctPatients.length,
      hint: "Scoped to your practice",
      icon: Users,
    },
    {
      label: "Issued Prescriptions",
      value: issuedPrescriptions,
      hint: "Routed to hospital pharmacy",
      icon: Pill,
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
            Clinical Console — {user.name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 px-6 text-xs text-copy-muted">
          <p className="max-w-2xl leading-relaxed">
            Connected to{" "}
            <span className="font-medium text-copy-primary">
              {user.hospitalName ?? "Assigned Hospital"}
            </span>
            . All patient clinical timelines, consultation actions, and
            structured medicine prescriptions are strictly scoped to your
            practice and hospital.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/doctor/patients"
              className="inline-flex items-center gap-1.5 rounded-xl border border-surface-border bg-elevated px-3.5 py-2 font-medium text-copy-primary hover:border-brand/40 hover:text-brand"
            >
              My Patients <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/doctor/prescriptions"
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

export default function DoctorPortalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="h-48 animate-pulse rounded-2xl border border-surface-border bg-surface" />
      }
    >
      <DoctorDashboardContent />
    </React.Suspense>
  );
}
