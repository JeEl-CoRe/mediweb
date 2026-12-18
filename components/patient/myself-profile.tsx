"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { PATIENT_PROFILE_COMPLETED_EVENT } from "@/components/patient/patient-onboarding-gate";
import type { PatientAboutMeProfile } from "@/lib/services/patient-profile";
import { BLOOD_GROUP_OPTIONS } from "@/lib/validators/patient-profile";
import { PATIENT_GENDER_OPTIONS } from "@/lib/validators/receptionist";

interface MyselfProfileProps {
  initialProfile: PatientAboutMeProfile;
  isSetupFlow?: boolean;
}

export function MyselfProfile({
  initialProfile,
  isSetupFlow = false,
}: MyselfProfileProps): React.JSX.Element {
  const router = useRouter();
  const [profile, setProfile] =
    React.useState<PatientAboutMeProfile>(initialProfile);

  const [name, setName] = React.useState(initialProfile.name);
  const [phone, setPhone] = React.useState(initialProfile.phone ?? "");
  const [age, setAge] = React.useState(
    initialProfile.age !== null ? String(initialProfile.age) : ""
  );
  const [gender, setGender] = React.useState(initialProfile.gender ?? "");
  const [bloodGroup, setBloodGroup] = React.useState(
    initialProfile.bloodGroup ?? ""
  );
  const [allergies, setAllergies] = React.useState(
    initialProfile.allergies ?? ""
  );
  const [emergencyContact, setEmergencyContact] = React.useState(
    initialProfile.emergencyContact ?? ""
  );
  const [address, setAddress] = React.useState(initialProfile.address ?? "");

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const isOnboarding = isSetupFlow || !profile.isComplete;
  const patientInitial =
    (name.trim() || profile.name.trim()).charAt(0).toUpperCase() || "P";

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (name.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid phone number (at least 7 digits).");
      return;
    }
    const parsedAge = Number(age);
    if (
      age.trim() === "" ||
      !Number.isInteger(parsedAge) ||
      parsedAge < 0 ||
      parsedAge > 130
    ) {
      setError("Please enter a valid age between 0 and 130.");
      return;
    }
    if (!gender) {
      setError("Please select your gender (Male, Female, or Other).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/patient/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          age: parsedAge,
          gender,
          bloodGroup,
          allergies: allergies.trim(),
          emergencyContact: emergencyContact.trim(),
          address: address.trim(),
        }),
      });

      const data = (await res.json()) as {
        profile?: PatientAboutMeProfile;
        error?: string;
      };

      if (!res.ok || !data.profile) {
        setError(data.error ?? "Unable to save your About Me details.");
        return;
      }

      const wasIncomplete = !profile.isComplete || isSetupFlow;
      setProfile(data.profile);
      if (data.profile.isComplete && typeof window !== "undefined") {
        window.dispatchEvent(new Event(PATIENT_PROFILE_COMPLETED_EVENT));
      }
      setSuccessMsg(
        wasIncomplete
          ? "About Me profile completed! Taking you to Discover Hospitals..."
          : "Your About Me profile has been updated and synced across your bookings."
      );
      router.refresh();

      if (wasIncomplete) {
        router.push("/patient");
      }
    } catch {
      setError("Network error while saving your About Me profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cardless Top Profile Summary Header (matches EMR & consumer app style) */}
      <section className="space-y-3 border-b border-slate-300/50 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#ECC754] font-sans text-2xl font-extrabold text-white shadow-sm">
              {patientInitial}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {profile.isComplete ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#1E7A56]/35 bg-[#E8F8F0]/90 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#135D41] uppercase">
                    <CheckCircle2 className="size-3" />
                    Profile Complete
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#B45309]/40 bg-amber-50/95 px-3 py-0.5 text-[11px] font-bold tracking-wide text-[#92400E] uppercase">
                    <Sparkles className="size-3" />
                    First-Time Setup Required
                  </span>
                )}
                {(profile.gender || profile.age !== null) && (
                  <span className="rounded-full border border-slate-300/90 bg-white/80 px-3 py-0.5 font-mono text-[11px] font-bold tracking-wide text-[#334155] uppercase">
                    {[
                      profile.gender,
                      profile.age !== null ? `(${profile.age}Y)` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
                {profile.bloodGroup && (
                  <span className="rounded-full border border-[#F3B8C8] bg-[#FCEBF0]/90 px-3 py-0.5 font-mono text-[11px] font-bold text-[#9F1239]">
                    {profile.bloodGroup}
                  </span>
                )}
              </div>

              <h1 className="truncate font-sans text-2xl leading-tight font-extrabold tracking-tight text-[#1E293B] uppercase sm:text-[26px]">
                {profile.name}
              </h1>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#C7DAFA] bg-[#DFE9FC] px-4 py-2 text-xs font-bold text-[#1D4ED8]">
            <ShieldCheck className="size-4" />
            Private to Your Account
          </span>
        </div>

        {/* Soft Mint At-a-Glance Identity Strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-xl border border-[#A7DFC6] bg-[#E8F8F0]/90 px-4 py-3 backdrop-blur-sm">
          <span className="text-xs font-extrabold tracking-wider text-[#1E293B] uppercase">
            ABOUT ME:
          </span>

          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
              EMAIL
            </span>
            <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-bold text-[#135D41] sm:text-sm">
              {profile.email}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
              PHONE
            </span>
            <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41] sm:text-sm">
              {profile.phone || "Not added yet"}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
              AGE
            </span>
            <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41] sm:text-sm">
              {profile.age !== null ? `${profile.age} yrs` : "Not added yet"}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-[#475569] uppercase">
              GENDER
            </span>
            <span className="rounded-md border border-[#1E7A56]/60 bg-white/85 px-2.5 py-0.5 font-mono text-xs font-bold text-[#135D41] sm:text-sm">
              {profile.gender || "Not selected"}
            </span>
          </div>
        </div>
      </section>

      {/* First-Time Onboarding Banner */}
      {isOnboarding && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/90 px-5 py-4 text-sm text-[#003732] shadow-sm">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-[#00685F]" />
          <div className="space-y-1">
            <p className="font-extrabold text-[#0F172A]">
              Welcome to MediWeb! Complete your About Me profile to get started.
            </p>
            <p className="text-xs font-medium text-[#475569] sm:text-sm">
              Your email (<strong className="font-mono text-[#003732]">{profile.email}</strong>) is automatically fetched from your login. Please fill in your{" "}
              <strong className="text-[#0F172A]">Name</strong>,{" "}
              <strong className="text-[#0F172A]">Phone Number</strong>,{" "}
              <strong className="text-[#0F172A]">Age</strong>, and{" "}
              <strong className="text-[#0F172A]">Gender</strong> below so hospitals and doctors have accurate information for your consultations.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-4 py-3 text-xs font-bold text-[#881337] sm:text-sm"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/90 px-4 py-3 text-xs font-bold text-[#003732] sm:text-sm">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Full-Fledged About Me Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Essential Personal Information */}
        <section className="glass-card space-y-5 p-6 lg:p-7">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3.5">
            <div className="space-y-0.5">
              <h2 className="flex items-center gap-2 font-sans text-lg font-extrabold tracking-tight text-[#0F172A]">
                <UserRound className="size-5 text-[#00685F]" />
                Personal Information
              </h2>
              <p className="text-xs font-medium text-[#475569]">
                Shared automatically with hospitals and doctors when you book an
                appointment.
              </p>
            </div>
            <span className="rounded-full border border-[#00685F]/30 bg-[#E6F4F1]/80 px-3 py-1 text-[11px] font-bold text-[#003732]">
              Required Details
            </span>
          </header>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Full Name */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <UserRound className="size-3.5 text-[#00685F]" />
                Full Name <span className="text-[#E11D48]">*</span>
              </span>
              <input
                id="myself-name"
                required
                placeholder="e.g. Aarav Patel"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input h-11 px-4 text-sm font-medium"
              />
            </label>

            {/* Email (Auto-Fetched from Login, Read-Only) */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center justify-between gap-2 text-xs font-bold text-[#0F172A]">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-3.5 text-[#00685F]" />
                  Email Address
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold text-[#003732]">
                  <Lock className="size-2.5" />
                  Fetched from login
                </span>
              </span>
              <input
                id="myself-email"
                type="email"
                readOnly
                value={profile.email}
                className="h-11 cursor-not-allowed rounded-xl border border-slate-200/90 bg-slate-100/75 px-4 font-mono text-sm font-medium text-[#475569] focus:outline-none"
              />
            </label>

            {/* Phone Number */}
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Phone className="size-3.5 text-[#00685F]" />
                Phone Number <span className="text-[#E11D48]">*</span>
              </span>
              <input
                id="myself-phone"
                type="tel"
                required
                placeholder="e.g. +91-9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input h-11 px-4 font-mono text-sm font-medium"
              />
            </label>

            {/* Age & Gender paired cleanly */}
            <div className="grid grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                  <Calendar className="size-3.5 text-[#00685F]" />
                  Age (Years) <span className="text-[#E11D48]">*</span>
                </span>
                <input
                  id="myself-age"
                  type="number"
                  required
                  min={0}
                  max={130}
                  step={1}
                  placeholder="e.g. 28"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="glass-input h-11 px-4 font-mono text-sm font-medium"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#0F172A]">
                  Gender <span className="text-[#E11D48]">*</span>
                </span>
                <select
                  id="myself-gender"
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="glass-input h-11 px-3.5 text-sm font-medium"
                >
                  <option value="" disabled>
                    Select gender...
                  </option>
                  {PATIENT_GENDER_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </section>

        {/* Section 2: Health & Emergency Profile (Optional) */}
        <section className="glass-card space-y-5 p-6 lg:p-7">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3.5">
            <div className="space-y-0.5">
              <h2 className="flex items-center gap-2 font-sans text-lg font-extrabold tracking-tight text-[#0F172A]">
                <HeartPulse className="size-5 text-[#00685F]" />
                Health &amp; Emergency Details
              </h2>
              <p className="text-xs font-medium text-[#475569]">
                Helpful clinical details that appear on your doctor&apos;s
                consultation screen for safer care.
              </p>
            </div>
            <span className="rounded-full border border-white/80 bg-white/60 px-3 py-1 text-[11px] font-bold text-[#475569]">
              Optional
            </span>
          </header>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Droplets className="size-3.5 text-[#00685F]" />
                Blood Group
              </span>
              <select
                id="myself-blood-group"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="glass-input h-11 px-3.5 font-mono text-sm font-medium"
              >
                <option value="">Not specified</option>
                {BLOOD_GROUP_OPTIONS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Phone className="size-3.5 text-[#00685F]" />
                Emergency Contact
              </span>
              <input
                id="myself-emergency"
                placeholder="e.g. Father · +91-9876500000"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="glass-input h-11 px-4 text-sm font-medium"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#0F172A]">
                Known Allergies
              </span>
              <input
                id="myself-allergies"
                placeholder="e.g. Penicillin, Dust, or None"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="glass-input h-11 px-4 text-sm font-medium"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <MapPin className="size-3.5 text-[#00685F]" />
                Home Address
              </span>
              <input
                id="myself-address"
                placeholder="e.g. Navrangpura, Ahmedabad 380009"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="glass-input h-11 px-4 text-sm font-medium"
              />
            </label>
          </div>
        </section>

        {/* Bottom Save Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300/50 pt-4">
          <p className="text-xs font-medium text-[#475569]">
            Member since{" "}
            <span className="font-mono font-bold text-[#0F172A]">
              {new Date(profile.createdAt).toLocaleDateString("en-IN", {
                dateStyle: "medium",
              })}
            </span>
          </p>

          <button
            type="submit"
            disabled={saving}
            className="glass-btn-solid h-11 px-7 text-sm"
          >
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving About Me...
              </>
            ) : isOnboarding ? (
              <>
                <span>Save &amp; Continue to MediWeb</span>
                <ArrowRight className="size-4" />
              </>
            ) : (
              <>
                <Save className="size-4" />
                Save Profile Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
