import * as React from "react";
import { BedDouble, Building2, KeyRound, MapPin, Phone } from "lucide-react";
import { CopyCodeButton } from "@/components/layout/copy-code-button";
import { AutoRefreshSync } from "@/components/layout/live-sync-badge";
import { computeAvailableBedCount, getBedCategoryLabel } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";

async function ReceptionistHospitalContent(): Promise<React.JSX.Element> {
  const user = await requireRole("RECEPTIONIST");
  if (!user.hospitalId) {
    return (
      <div className="glass-card p-6 text-sm text-[#475569]">
        No hospital is linked to your staff account.
      </div>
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
      <div className="glass-card p-6 text-sm text-[#475569]">
        Hospital record not found.
      </div>
    );
  }

  const totalAvailable = hospital.beds.reduce(
    (sum, b) => sum + computeAvailableBedCount(b),
    0
  );
  const totalCapacity = hospital.beds.reduce((sum, b) => sum + b.totalCount, 0);

  return (
    <section className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">
            Hospital, Invite Codes &amp; Bed Inventory
          </h1>
          <p className="text-sm text-[#475569]">
            Connected hospital profile, staff onboarding codes, and live room
            availability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-[#00685F]/30 bg-[#E6F4F1]/80 px-3.5 py-1.5 text-xs font-bold text-[#003732]">
            {hospital.isConnected ? "CONNECTED (30 KM INDEXED)" : "OFFLINE"}
          </span>
          <AutoRefreshSync intervalMs={10000} />
        </div>
      </div>

      {/* Hospital Profile Card */}
      <div className="glass-card space-y-5 p-6 lg:p-7">
        <header className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#0F172A]">
            <Building2 className="size-5 text-[#00685F]" />
            {hospital.name}
          </h2>
          {hospital.description && (
            <p className="max-w-prose text-sm text-[#475569]">
              {hospital.description}
            </p>
          )}
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="glass-inset space-y-1.5 p-4 text-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
              <MapPin className="size-3.5 text-[#00685F]" />
              Registered Address &amp; Coordinates
            </p>
            <p className="font-bold text-[#0F172A]">{hospital.addressLine}</p>
            <p className="text-xs text-[#475569]">
              {hospital.area}, {hospital.city}, {hospital.state}{" "}
              {hospital.postalCode}
            </p>
            <p className="pt-1 font-mono text-xs text-[#475569]">
              lat: {hospital.latitude} · lng: {hospital.longitude}
            </p>
          </div>

          <div className="glass-inset space-y-2 p-4 text-sm">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
              <Phone className="size-3.5 text-[#00685F]" />
              Contact &amp; Specialties
            </p>
            <p className="font-mono font-semibold text-[#0F172A]">
              {hospital.phone}
            </p>
            {hospital.email && (
              <p className="text-xs text-[#475569]">{hospital.email}</p>
            )}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {hospital.specialties.map((spec) => (
                <span
                  key={spec}
                  className="rounded-full border border-white/85 bg-white/60 px-3 py-0.5 text-xs font-bold text-[#475569]"
                >
                  {spec}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Staff Invite Codes */}
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
            <KeyRound className="size-5 text-[#00685F]" />
            Role-Scoped Staff Invite Codes
          </h2>
          <p className="text-sm text-[#475569]">
            Provide these codes to verified Doctors, Receptionists, and
            Pharmacists joining {hospital.name}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {hospital.inviteCodes.map((invite) => (
            <div
              key={invite.id}
              className="glass-card flex flex-col justify-between gap-3 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#003732]">
                  {invite.role}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#475569]">
                  {invite.usedCount}/{invite.maxUses} used
                </span>
              </div>
              <p className="font-mono text-base font-bold text-[#0F172A]">
                {invite.code}
              </p>
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-bold ${
                    invite.isActive ? "text-[#047857]" : "text-[#E11D48]"
                  }`}
                >
                  {invite.isActive ? "Active" : "Disabled"}
                </span>
                <CopyCodeButton code={invite.code} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bed Inventory */}
      <div className="glass-card space-y-4 p-6 lg:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#0F172A]">
            <BedDouble className="size-5 text-[#00685F]" />
            Bed Inventory ({totalAvailable}/{totalCapacity} available)
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hospital.beds
            .filter((bed) => bed.totalCount > 0)
            .map((bed) => {
              const available = computeAvailableBedCount(bed);
              return (
                <div
                  key={bed.id}
                  className="glass-inset flex items-center justify-between px-4 py-3.5 text-xs"
                >
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">
                      {getBedCategoryLabel(bed.type)}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {bed.ward ?? "Standard"} · {bed.occupiedCount} occupied
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-[#003732]">
                      ₹{bed.pricePerDay}/day
                    </p>
                    <p
                      className={`font-mono text-[11px] font-semibold ${
                        available > 0 ? "text-[#047857]" : "text-[#B45309]"
                      }`}
                    >
                      {available}/{bed.totalCount} OPEN
                    </p>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </section>
  );
}

export default function ReceptionistHospitalPage(): React.JSX.Element {
  return (
    <React.Suspense
      fallback={
        <div className="glass-card h-64 animate-pulse" />
      }
    >
      <ReceptionistHospitalContent />
    </React.Suspense>
  );
}
