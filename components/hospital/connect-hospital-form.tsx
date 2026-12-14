"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  BedDouble,
  Building2,
  CheckCircle2,
  Clock,
  FileBadge2,
  ImagePlus,
  IndianRupee,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BED_CATEGORIES, type BedCategoryType } from "@/lib/beds";

interface BedCategoryDraft {
  type: BedCategoryType;
  label: string;
  ward: string;
  totalCount: string;
  pricePerDay: string;
}

interface SubmittedResponse {
  referenceId: string;
  hospital: {
    id: string;
    name: string;
    slug: string;
    area: string;
    city: string;
    state: string;
    postalCode: string;
    latitude: number;
    longitude: number;
    approvalStatus: "PENDING_REVIEW";
    licenseNumber: string | null;
  };
  bedCount: number;
  geocodedSource: "manual" | "nominatim";
}

const DEFAULT_SPECIALTIES = [
  "General Medicine",
  "Cardiology",
  "Orthopedics",
  "Emergency",
  "Pediatrics",
  "Neurology",
  "Surgery",
  "Maternity",
] as const;

const INITIAL_BED_CATEGORIES: BedCategoryDraft[] = [
  {
    type: "GENERAL",
    label: BED_CATEGORIES[0].label,
    ward: BED_CATEGORIES[0].defaultWard,
    totalCount: "30",
    pricePerDay: String(BED_CATEGORIES[0].defaultPricePerDay),
  },
  {
    type: "SEMI_PRIVATE",
    label: BED_CATEGORIES[1].label,
    ward: BED_CATEGORIES[1].defaultWard,
    totalCount: "15",
    pricePerDay: String(BED_CATEGORIES[1].defaultPricePerDay),
  },
  {
    type: "PRIVATE",
    label: BED_CATEGORIES[2].label,
    ward: BED_CATEGORIES[2].defaultWard,
    totalCount: "10",
    pricePerDay: String(BED_CATEGORIES[2].defaultPricePerDay),
  },
  {
    type: "ICU",
    label: BED_CATEGORIES[3].label,
    ward: BED_CATEGORIES[3].defaultWard,
    totalCount: "8",
    pricePerDay: String(BED_CATEGORIES[3].defaultPricePerDay),
  },
  {
    type: "EMERGENCY",
    label: BED_CATEGORIES[4].label,
    ward: BED_CATEGORIES[4].defaultWard,
    totalCount: "5",
    pricePerDay: String(BED_CATEGORIES[4].defaultPricePerDay),
  },
];

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function ConnectHospitalForm(): React.JSX.Element {
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [specialties, setSpecialties] = React.useState<string[]>([
    "General Medicine",
    "Emergency",
  ]);
  const [customSpecialty, setCustomSpecialty] = React.useState("");

  // Applicant & license verification
  const [submittedByName, setSubmittedByName] = React.useState("");
  const [submittedByEmail, setSubmittedByEmail] = React.useState("");
  const [licenseNumber, setLicenseNumber] = React.useState("");
  const [licenseFile, setLicenseFile] = React.useState<File | null>(null);
  const [licensePreviewUrl, setLicensePreviewUrl] = React.useState<string | null>(
    null
  );

  // Structured address & coordinates
  const [addressLine, setAddressLine] = React.useState("");
  const [area, setArea] = React.useState("");
  const [city, setCity] = React.useState("");
  const [stateName, setStateName] = React.useState("");
  const [postalCode, setPostalCode] = React.useState("");
  const [latitude, setLatitude] = React.useState("");
  const [longitude, setLongitude] = React.useState("");
  const [showManualCoords, setShowManualCoords] = React.useState(false);
  const [resolvedLabel, setResolvedLabel] = React.useState<string | null>(null);
  const [geocoding, setGeocoding] = React.useState(false);

  // Initial 5 bed category counters
  const [bedCategories, setBedCategories] = React.useState<BedCategoryDraft[]>(
    INITIAL_BED_CATEGORIES
  );

  // Submission state
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<SubmittedResponse | null>(null);

  React.useEffect(() => {
    return () => {
      if (licensePreviewUrl) {
        URL.revokeObjectURL(licensePreviewUrl);
      }
    };
  }, [licensePreviewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const selected = event.target.files?.[0];
    if (!selected) return;

    if (!ACCEPTED_TYPES.has(selected.type)) {
      setError("Upload a valid JPEG, PNG, or WebP photo of your license.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("License photo must be 5 MB or smaller.");
      return;
    }

    setError(null);
    if (licensePreviewUrl) {
      URL.revokeObjectURL(licensePreviewUrl);
    }
    setLicenseFile(selected);
    setLicensePreviewUrl(URL.createObjectURL(selected));
  }

  function clearLicenseFile(): void {
    if (licensePreviewUrl) {
      URL.revokeObjectURL(licensePreviewUrl);
    }
    setLicenseFile(null);
    setLicensePreviewUrl(null);
  }

  function toggleSpecialty(item: string): void {
    setSpecialties((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  }

  function addCustomSpecialty(): void {
    const trimmed = customSpecialty.trim();
    if (trimmed.length < 2) return;
    if (!specialties.includes(trimmed)) {
      setSpecialties((prev) => [...prev, trimmed]);
    }
    setCustomSpecialty("");
  }

  function updateBedCategory(
    type: BedCategoryType,
    field: "ward" | "totalCount" | "pricePerDay",
    value: string
  ): void {
    setBedCategories((prev) =>
      prev.map((row) => (row.type === type ? { ...row, [field]: value } : row))
    );
  }

  const totalConfiguredBeds = bedCategories.reduce(
    (sum, b) => sum + (Math.max(0, Number(b.totalCount) || 0)),
    0
  );

  async function handleResolveAddress(): Promise<void> {
    const query = [addressLine, area, city, stateName, postalCode]
      .filter((part) => part.trim().length > 0)
      .join(", ");

    if (query.length < 3) {
      setError("Enter at least area and city before verifying coordinates.");
      return;
    }

    setError(null);
    setResolvedLabel(null);
    setGeocoding(true);

    try {
      const res = await fetch(
        `/api/hospitals/geocode?q=${encodeURIComponent(query)}`
      );
      const data = (await res.json()) as {
        latitude?: number;
        longitude?: number;
        displayName?: string;
        error?: string;
      };

      if (!res.ok || data.latitude === undefined || data.longitude === undefined) {
        setShowManualCoords(true);
        setError(
          data.error ??
            "Could not locate that address automatically. Enter coordinates manually."
        );
        return;
      }

      setLatitude(String(data.latitude));
      setLongitude(String(data.longitude));
      setResolvedLabel(data.displayName ?? query);
      setShowManualCoords(true);
    } catch {
      setShowManualCoords(true);
      setError("Network error contacting geocoder. Enter coordinates manually.");
    } finally {
      setGeocoding(false);
    }
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);

    if (!licenseFile) {
      setError("Please upload a clear photo of your medical or hospital license.");
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        name,
        submittedByName,
        submittedByEmail,
        licenseNumber,
        phone,
        email,
        description,
        specialties,
        addressLine,
        area,
        city,
        state: stateName,
        postalCode,
        latitude: latitude.trim() === "" ? undefined : Number(latitude),
        longitude: longitude.trim() === "" ? undefined : Number(longitude),
        beds: bedCategories.map((b) => ({
          type: b.type,
          ward: b.ward,
          totalCount: Math.max(0, Number(b.totalCount) || 0),
          pricePerDay: Math.max(0, Number(b.pricePerDay) || 0),
        })),
      };

      const formData = new FormData();
      formData.set("payload", JSON.stringify(payload));
      formData.set("licensePhoto", licenseFile);

      const res = await fetch("/api/hospitals/connect", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as SubmittedResponse & {
        error?: string;
        code?: string;
      };

      if (!res.ok) {
        if (data.code === "GEOCODE_FAILED") {
          setShowManualCoords(true);
        }
        setError(
          data.error ?? "Unable to submit hospital request. Check your inputs."
        );
        return;
      }

      setResult(data);
      clearLicenseFile();
    } catch {
      setError("Network error while submitting application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <Card className="w-full rounded-2xl border border-state-warning/40 bg-surface py-7 ring-0">
        <CardHeader className="px-6 pb-4">
          <div className="mb-2 inline-flex w-fit items-center gap-2 rounded-xl border border-state-warning/40 bg-state-warning/10 px-3 py-1 text-xs font-medium text-state-warning">
            <Clock className="size-4" />
            Submitted for Manual License Verification
          </div>
          <CardTitle className="text-2xl font-semibold text-copy-primary">
            {result.hospital.name}
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Reference ID:{" "}
            <span className="font-mono font-semibold text-brand">
              {result.referenceId}
            </span>{" "}
            · License:{" "}
            <span className="font-mono text-copy-secondary">
              {result.hospital.licenseNumber}
            </span>{" "}
            · {result.hospital.area}, {result.hospital.city},{" "}
            {result.hospital.state}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5 px-6">
          <div className="rounded-2xl border border-surface-border bg-elevated p-5 text-xs leading-relaxed text-copy-secondary">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-copy-primary">
              <ShieldCheck className="size-4 text-brand" />
              What Happens Next
            </p>
            <ul className="space-y-1.5 text-copy-muted">
              <li>
                1. Our verification reviewer inspects your uploaded license
                document and hospital registration details.
              </li>
              <li>
                2. Once approved, your hospital goes live in the{" "}
                <strong className="text-copy-primary">30 km</strong> patient
                search network and your 3 role-scoped staff invite codes
                (Doctor, Receptionist, Pharmacy) are issued.
              </li>
              <li>
                3. For privacy and storage hygiene, your uploaded license photo
                is <strong className="text-copy-primary">automatically deleted</strong>{" "}
                from our database the moment your request is reviewed.
              </li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResult(null)}
              className="h-10 rounded-xl border-surface-border bg-elevated px-4 text-xs text-copy-secondary"
            >
              Submit Another Application
            </Button>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand/90"
            >
              Return to MediWeb Home
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Section 1: License Verification & Applicant */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <FileBadge2 className="size-4 text-brand" />
            1. Doctor / Hospital License Verification (Required)
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Upload a clear photo of your valid medical or hospital registration
            license. The photo is reviewed manually and automatically deleted
            from our database immediately after approval or rejection.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="applicant-name"
                className="text-xs font-medium text-copy-secondary"
              >
                Lead Doctor / Applicant Name
              </label>
              <Input
                id="applicant-name"
                required
                placeholder="Dr. Rajesh Patel"
                value={submittedByName}
                onChange={(e) => setSubmittedByName(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="applicant-email"
                className="text-xs font-medium text-copy-secondary"
              >
                Applicant Email
              </label>
              <Input
                id="applicant-email"
                type="email"
                required
                placeholder="director@hospital.org"
                value={submittedByEmail}
                onChange={(e) => setSubmittedByEmail(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="license-number"
                className="text-xs font-medium text-copy-secondary"
              >
                Medical / Hospital License No.
              </label>
              <Input
                id="license-number"
                required
                placeholder="e.g. GJ-HOSP-2026-4410"
                value={licenseNumber}
                onChange={(e) => setLicenseNumber(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated font-mono text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>
          </div>

          {/* License Photo Upload Dropzone */}
          <div className="space-y-2">
            <span className="text-xs font-medium text-copy-secondary">
              License Photo (JPEG, PNG, or WebP · Max 5 MB)
            </span>

            {licensePreviewUrl && licenseFile ? (
              <div className="relative flex flex-col gap-3 rounded-2xl border border-brand/40 bg-elevated p-4 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={licensePreviewUrl}
                  alt="Uploaded license preview"
                  className="h-28 w-44 rounded-xl border border-surface-border object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-sm font-medium text-copy-primary">
                    {licenseFile.name}
                  </p>
                  <p className="font-mono text-xs text-copy-muted">
                    {licenseFile.type} ·{" "}
                    {(licenseFile.size / 1024).toFixed(1)} KB
                  </p>
                  <p className="text-[11px] text-state-success">
                    Ready for manual verification (auto-deleted after review)
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearLicenseFile}
                  className="h-8 self-start rounded-xl border-surface-border bg-surface text-xs text-copy-muted hover:text-state-error"
                >
                  <X className="size-3.5" />
                  Remove
                </Button>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-subtle-border bg-elevated/60 px-6 py-7 text-center transition-colors hover:border-brand/60 hover:bg-elevated">
                <div className="flex size-10 items-center justify-center rounded-xl border border-surface-border bg-surface text-brand">
                  <ImagePlus className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-medium text-copy-primary">
                    Click to upload license photo
                  </p>
                  <p className="mt-0.5 text-xs text-copy-muted">
                    JPEG, PNG, or WebP up to 5 MB · Auto-deleted after review
                  </p>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Hospital Details & Specialties */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Building2 className="size-4 text-brand" />
            2. Hospital Details &amp; Specialties
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Public profile shown to patients discovering approved hospitals in
            their 30 km area.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="hosp-name"
                className="text-xs font-medium text-copy-secondary"
              >
                Hospital Name
              </label>
              <Input
                id="hosp-name"
                required
                placeholder="e.g. CityCare Multispeciality Hospital"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-phone"
                className="text-xs font-medium text-copy-secondary"
              >
                Front Desk Phone
              </label>
              <Input
                id="hosp-phone"
                required
                placeholder="+91-79-26401100"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-email"
                className="text-xs font-medium text-copy-secondary"
              >
                Public Contact Email (optional)
              </label>
              <Input
                id="hosp-email"
                type="email"
                placeholder="desk@hospital.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="hosp-desc"
                className="text-xs font-medium text-copy-secondary"
              >
                Short Overview (optional)
              </label>
              <Textarea
                id="hosp-desc"
                rows={2}
                placeholder="24/7 emergency care, trauma center, ICU, and outpatient specialties..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-copy-secondary">
              Medical Specialties ({specialties.length} selected)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_SPECIALTIES.map((spec) => {
                const selected = specialties.includes(spec);
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpecialty(spec)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-brand bg-accent-dim text-brand"
                        : "border-surface-border bg-elevated text-copy-muted hover:text-copy-primary"
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
              {specialties
                .filter(
                  (s) =>
                    !(DEFAULT_SPECIALTIES as readonly string[]).includes(s)
                )
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    onClick={() => toggleSpecialty(custom)}
                    className="rounded-xl border border-brand bg-accent-dim px-3 py-1.5 text-xs font-medium text-brand"
                  >
                    {custom} ×
                  </button>
                ))}
            </div>
            <div className="flex gap-2 pt-1">
              <Input
                placeholder="Add another specialty..."
                value={customSpecialty}
                onChange={(e) => setCustomSpecialty(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomSpecialty();
                  }
                }}
                className="h-9 max-w-xs rounded-xl border-surface-border bg-elevated text-xs text-copy-primary placeholder:text-copy-faint"
              />
              <Button
                type="button"
                variant="outline"
                onClick={addCustomSpecialty}
                className="h-9 rounded-xl border-surface-border bg-elevated px-3 text-xs text-copy-secondary"
              >
                <Plus className="size-3.5" />
                Add
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 3: Address & 30 km Geocoding */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <MapPin className="size-4 text-brand" />
            3. Hospital Address (Powers 30 km Patient Discovery)
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Geocoded via OpenStreetMap Nominatim so approved hospitals appear in
            30 km area searches.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="hosp-addr"
                className="text-xs font-medium text-copy-secondary"
              >
                Street / Building Address
              </label>
              <Input
                id="hosp-addr"
                required
                placeholder="e.g. 42 SG Highway, Near Prahladnagar Circle"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-area"
                className="text-xs font-medium text-copy-secondary"
              >
                Area / Locality
              </label>
              <Input
                id="hosp-area"
                required
                placeholder="e.g. Prahladnagar"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-city"
                className="text-xs font-medium text-copy-secondary"
              >
                City
              </label>
              <Input
                id="hosp-city"
                required
                placeholder="e.g. Ahmedabad"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-state"
                className="text-xs font-medium text-copy-secondary"
              >
                State
              </label>
              <Input
                id="hosp-state"
                required
                placeholder="e.g. Gujarat"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="hosp-pin"
                className="text-xs font-medium text-copy-secondary"
              >
                Postal / PIN Code
              </label>
              <Input
                id="hosp-pin"
                required
                placeholder="e.g. 380015"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated font-mono text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={geocoding}
              onClick={handleResolveAddress}
              className="h-9 rounded-xl border-brand/40 bg-accent-dim px-3.5 text-xs font-medium text-brand hover:bg-brand/20"
            >
              {geocoding ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Locating Address...
                </>
              ) : (
                <>
                  <Search className="size-3.5" />
                  Verify &amp; Resolve Coordinates
                </>
              )}
            </Button>

            <button
              type="button"
              onClick={() => setShowManualCoords((v) => !v)}
              className="text-xs text-copy-muted underline-offset-4 hover:text-copy-primary hover:underline"
            >
              {showManualCoords
                ? "Hide manual coordinates"
                : "Enter coordinates manually (fallback)"}
            </button>
          </div>

          {resolvedLabel && (
            <div className="flex items-start gap-2 rounded-xl border border-state-success/30 bg-state-success/10 px-3.5 py-2.5 text-xs text-state-success">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>
                Resolved:{" "}
                <strong className="font-mono">
                  {latitude}, {longitude}
                </strong>{" "}
                — {resolvedLabel}
              </span>
            </div>
          )}

          {showManualCoords && (
            <div className="grid gap-3 rounded-xl border border-surface-border bg-elevated/70 p-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="hosp-lat"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Latitude (optional override)
                </label>
                <Input
                  id="hosp-lat"
                  type="number"
                  step="any"
                  placeholder="e.g. 23.0225"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="h-9 rounded-xl border-surface-border bg-surface font-mono text-xs text-copy-primary"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="hosp-lng"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Longitude (optional override)
                </label>
                <Input
                  id="hosp-lng"
                  type="number"
                  step="any"
                  placeholder="e.g. 72.5714"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="h-9 rounded-xl border-surface-border bg-surface font-mono text-xs text-copy-primary"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section 4: 5 Bed Categories & Capacity Counters */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
                <BedDouble className="size-4 text-brand" />
                4. Bed Capacity by Category &amp; Per-Day Pricing
              </CardTitle>
              <CardDescription className="text-xs text-copy-muted">
                Enter how many beds your hospital has in each of the 5
                categories (enter 0 if a category is not offered). Your
                receptionist can update counts and prices anytime after
                approval.
              </CardDescription>
            </div>
            <span className="rounded-xl border border-brand/30 bg-accent-dim px-3 py-1 font-mono text-xs font-semibold text-brand">
              Total: {totalConfiguredBeds} beds
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5 px-6">
          {bedCategories.map((cat) => (
            <div
              key={cat.type}
              className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-surface-border bg-elevated/60 p-3.5 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <p className="text-sm font-semibold text-copy-primary">
                  {cat.label}
                </p>
                <p className="font-mono text-[10px] text-copy-muted">
                  {cat.type}
                </p>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor={`cat-ward-${cat.type}`}
                  className="mb-1 block text-[10px] text-copy-muted"
                >
                  Ward Name
                </label>
                <Input
                  id={`cat-ward-${cat.type}`}
                  placeholder="Ward name"
                  value={cat.ward}
                  onChange={(e) =>
                    updateBedCategory(cat.type, "ward", e.target.value)
                  }
                  className="h-9 rounded-lg border-surface-border bg-surface text-xs text-copy-primary"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor={`cat-count-${cat.type}`}
                  className="mb-1 block text-[10px] text-copy-muted"
                >
                  No. of Beds
                </label>
                <Input
                  id={`cat-count-${cat.type}`}
                  type="number"
                  min={0}
                  max={5000}
                  step={1}
                  value={cat.totalCount}
                  onChange={(e) =>
                    updateBedCategory(cat.type, "totalCount", e.target.value)
                  }
                  className="h-9 rounded-lg border-surface-border bg-surface font-mono text-xs text-copy-primary"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor={`cat-price-${cat.type}`}
                  className="mb-1 block text-[10px] text-copy-muted"
                >
                  Price / Day (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-brand" />
                  <Input
                    id={`cat-price-${cat.type}`}
                    type="number"
                    min={0}
                    max={500000}
                    step={1}
                    value={cat.pricePerDay}
                    onChange={(e) =>
                      updateBedCategory(cat.type, "pricePerDay", e.target.value)
                    }
                    className="h-9 rounded-lg border-surface-border bg-surface pl-8 font-mono text-xs text-copy-primary"
                  />
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-xl border border-surface-border bg-elevated px-4 text-xs font-medium text-copy-secondary hover:text-copy-primary"
        >
          Cancel
        </Link>
        <Button
          type="submit"
          disabled={submitting}
          className="h-10 rounded-xl bg-brand px-6 text-sm font-semibold text-primary-foreground hover:bg-brand/90"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Submitting Application...
            </>
          ) : (
            "Submit Hospital for Manual Review"
          )}
        </Button>
      </div>
    </form>
  );
}
