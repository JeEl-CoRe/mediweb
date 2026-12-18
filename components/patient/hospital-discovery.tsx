"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Baby,
  BedDouble,
  Bone,
  Brain,
  Building2,
  ChevronDown,
  Compass,
  HeartHandshake,
  HeartPulse,
  LocateFixed,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Siren,
  Sparkles,
  Stethoscope,
  Wind,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { NearbyHospitalSummary } from "@/lib/services/patient-discovery";

interface NearbyApiResponse {
  origin: {
    latitude: number;
    longitude: number;
    label: string;
    source: "gps" | "area";
  };
  radiusKm: number;
  expanded: boolean;
  totalApprovedNetwork: number;
  count: number;
  hospitals: NearbyHospitalSummary[];
  error?: string;
}

type LocationPhase =
  | "detecting_gps"
  | "ready"
  | "gps_denied"
  | "error";

const MEDICAL_CATEGORIES = [
  { value: "All", label: "All Care", icon: Sparkles },
  { value: "Cardiology", label: "Cardiology", icon: HeartPulse },
  { value: "General Medicine", label: "General Med", icon: Stethoscope },
  { value: "Emergency", label: "Emergency", icon: Siren },
  { value: "Orthopedics", label: "Orthopedics", icon: Bone },
  { value: "Neurology", label: "Neurology", icon: Brain },
  { value: "Pediatrics", label: "Pediatrics", icon: Baby },
  { value: "Pulmonology", label: "Pulmonology", icon: Wind },
  { value: "Maternity", label: "Maternity", icon: HeartHandshake },
  { value: "Surgery", label: "Surgery", icon: Activity },
] as const;

export function HospitalDiscovery(): React.JSX.Element {
  const [phase, setPhase] = React.useState<LocationPhase>("detecting_gps");
  const [origin, setOrigin] = React.useState<NearbyApiResponse["origin"] | null>(
    null
  );
  const [hospitals, setHospitals] = React.useState<NearbyHospitalSummary[]>([]);
  const [totalNetwork, setTotalNetwork] = React.useState<number>(0);
  const [expanded, setExpanded] = React.useState<boolean>(false);
  const [specialty, setSpecialty] = React.useState<string>("All");
  const [keyword, setKeyword] = React.useState<string>("");
  const [areaInput, setAreaInput] = React.useState<string>("");
  const [showAreaEditor, setShowAreaEditor] = React.useState<boolean>(false);
  const [loading, setLoading] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [gpsHint, setGpsHint] = React.useState<string | null>(null);

  const fetchByCoordinates = React.useCallback(
    async (
      lat: number,
      lng: number,
      opts: {
        expand?: boolean;
        specialty?: string;
        q?: string;
        preserveOriginLabel?: boolean;
      } = {}
    ): Promise<void> => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
        });
        if (opts.preserveOriginLabel) params.set("skipReverse", "true");
        if (opts.expand) params.set("expand", "true");
        if (opts.specialty && opts.specialty !== "All") {
          params.set("specialty", opts.specialty);
        }
        if (opts.q?.trim()) params.set("q", opts.q.trim());

        const res = await fetch(`/api/hospitals/nearby?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as NearbyApiResponse;

        if (!res.ok) {
          setErrorMessage(data.error ?? "Unable to search nearby hospitals.");
          setPhase("error");
          return;
        }

        setOrigin((prev) =>
          opts.preserveOriginLabel && prev
            ? {
                ...data.origin,
                label: prev.label,
                source: prev.source,
              }
            : data.origin
        );
        setHospitals(data.hospitals);
        setTotalNetwork(data.totalApprovedNetwork);
        setExpanded(data.expanded);
        setPhase("ready");
      } catch {
        setErrorMessage("Network error while searching connected hospitals.");
        setPhase("error");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const fetchByArea = React.useCallback(
    async (
      areaQuery: string,
      opts: { expand?: boolean; specialty?: string; q?: string } = {}
    ): Promise<void> => {
      const cleaned = areaQuery.trim();
      if (cleaned.length < 2) {
        setErrorMessage(
          "Enter an area, city, or PIN code (at least 2 characters)."
        );
        return;
      }

      setLoading(true);
      setErrorMessage(null);
      setGpsHint(null);

      try {
        const params = new URLSearchParams({ area: cleaned });
        if (opts.expand) params.set("expand", "true");
        if (opts.specialty && opts.specialty !== "All") {
          params.set("specialty", opts.specialty);
        }
        if (opts.q?.trim()) params.set("q", opts.q.trim());

        const res = await fetch(`/api/hospitals/nearby?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as NearbyApiResponse;

        if (!res.ok) {
          setErrorMessage(
            data.error ?? `Could not find location "${cleaned}".`
          );
          return;
        }

        setOrigin(data.origin);
        setHospitals(data.hospitals);
        setTotalNetwork(data.totalApprovedNetwork);
        setExpanded(data.expanded);
        setShowAreaEditor(false);
        setPhase("ready");
      } catch {
        setErrorMessage("Network error while resolving your area.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const detectLiveLocation = React.useCallback((): void => {
    setErrorMessage(null);
    setGpsHint(null);

    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setPhase("gps_denied");
      setShowAreaEditor(true);
      setGpsHint(
        "Browser geolocation is unavailable. Enter your area, city, or PIN code to start your 30 km search."
      );
      return;
    }

    setPhase("detecting_gps");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setShowAreaEditor(false);
        void fetchByCoordinates(
          position.coords.latitude,
          position.coords.longitude,
          { expand: false, specialty: "All", q: "" }
        );
      },
      (geoErr) => {
        setPhase("gps_denied");
        setShowAreaEditor(true);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsHint(
            "Live location permission was denied. Enter your area, city, or PIN code below (or retry Live GPS)."
          );
        } else {
          setGpsHint(
            "Could not lock your live GPS right now. Enter your area, city, or PIN code to search within 30 km."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60_000 }
    );
  }, [fetchByCoordinates]);

  // Live-location-first: automatically detect patient GPS on first mount
  React.useEffect(() => {
    let active = true;
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      queueMicrotask(() => {
        if (!active) return;
        setPhase("gps_denied");
        setShowAreaEditor(true);
        setGpsHint(
          "Browser geolocation is unavailable. Enter your area, city, or PIN code to start your 30 km search."
        );
      });
      return () => {
        active = false;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return;
        setShowAreaEditor(false);
        void fetchByCoordinates(
          position.coords.latitude,
          position.coords.longitude,
          { expand: false, specialty: "All", q: "" }
        );
      },
      (geoErr) => {
        if (!active) return;
        setPhase("gps_denied");
        setShowAreaEditor(true);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsHint(
            "Live location permission was denied. Enter your area, city, or PIN code below (or retry Live GPS)."
          );
        } else {
          setGpsHint(
            "Could not lock your live GPS right now. Enter your area, city, or PIN code to search within 30 km."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60_000 }
    );

    return () => {
      active = false;
    };
  }, [fetchByCoordinates]);

  // Silent background auto-sync of nearby hospital bed counts & newly approved hospitals
  const silentSyncNearby = React.useCallback(async (): Promise<void> => {
    if (!origin) return;
    const params = new URLSearchParams({
      lat: String(origin.latitude),
      lng: String(origin.longitude),
      skipReverse: "true",
    });
    if (expanded) params.set("expand", "true");
    if (specialty && specialty !== "All") params.set("specialty", specialty);
    if (keyword.trim()) params.set("q", keyword.trim());

    const res = await fetch(`/api/hospitals/nearby?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as NearbyApiResponse;
    if (Array.isArray(data.hospitals)) {
      setHospitals(data.hospitals);
      setTotalNetwork(data.totalApprovedNetwork);
    }
  }, [origin, expanded, specialty, keyword]);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: silentSyncNearby,
    intervalMs: 8000,
    enabled: origin !== null && phase === "ready",
  });

  function handleAreaSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void fetchByArea(areaInput, {
      expand: expanded,
      specialty,
      q: keyword,
    });
  }

  function handleToggleExpand(nextExpand: boolean): void {
    setExpanded(nextExpand);
    if (origin) {
      void fetchByCoordinates(origin.latitude, origin.longitude, {
        expand: nextExpand,
        specialty,
        q: keyword,
        preserveOriginLabel: true,
      });
    }
  }

  function handleSpecialtyClick(nextSpecialty: string): void {
    setSpecialty(nextSpecialty);
    if (origin) {
      void fetchByCoordinates(origin.latitude, origin.longitude, {
        expand: expanded,
        specialty: nextSpecialty,
        q: keyword,
        preserveOriginLabel: true,
      });
    }
  }

  const keywordTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  React.useEffect(() => {
    return () => {
      if (keywordTimerRef.current) clearTimeout(keywordTimerRef.current);
    };
  }, []);

  function handleKeywordChange(nextValue: string): void {
    setKeyword(nextValue);
    if (keywordTimerRef.current) clearTimeout(keywordTimerRef.current);
    if (!origin) return;
    keywordTimerRef.current = setTimeout(() => {
      void fetchByCoordinates(origin.latitude, origin.longitude, {
        expand: expanded,
        specialty,
        q: nextValue,
        preserveOriginLabel: true,
      });
    }, 300);
  }

  function handleKeywordSearch(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (keywordTimerRef.current) clearTimeout(keywordTimerRef.current);
    if (origin) {
      void fetchByCoordinates(origin.latitude, origin.longitude, {
        expand: expanded,
        specialty,
        q: keyword,
        preserveOriginLabel: true,
      });
    }
  }

  return (
    <section className="space-y-6">
      {/* Cardless Floating Location, Search & Category Header */}
      <div className="space-y-4">
        {/* Row 1: Floating Location Picker */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowAreaEditor((v) => !v)}
            className="group min-w-0 text-left focus-visible:outline-none"
          >
            <div className="flex items-center gap-1.5">
              {phase === "detecting_gps" ? (
                <RefreshCw className="size-5 shrink-0 animate-spin text-[#00685F]" />
              ) : (
                <MapPin className="size-5 shrink-0 fill-[#00685F]/20 text-[#00685F]" />
              )}
              <span className="truncate text-lg font-extrabold tracking-tight text-[#0F172A] transition-colors group-hover:text-[#00685F] sm:text-xl">
                {phase === "detecting_gps"
                  ? "Detecting your location..."
                  : origin
                    ? origin.label
                    : "Select your location"}
              </span>
              <ChevronDown
                className={`size-4 shrink-0 text-[#475569] transition-transform duration-150 ${
                  showAreaEditor ? "rotate-180 text-[#00685F]" : ""
                }`}
              />
            </div>
            <p className="mt-0.5 truncate pl-6.5 text-xs font-medium text-[#475569] sm:text-sm">
              {phase === "detecting_gps"
                ? "Allow location access to find approved hospitals within 30 km"
                : origin
                  ? `${origin.source === "gps" ? "Live GPS" : "Selected Area"} · ${expanded ? "All Distances" : "Within 30 km"} · ${hospitals.length} approved hospital${hospitals.length === 1 ? "" : "s"} (${totalNetwork} in network)`
                  : "Tap to enter your neighborhood, city, or PIN code"}
            </p>
          </button>

          {origin && phase === "ready" && (
            <LiveSyncBadge
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={syncNow}
              label="Live Beds"
            />
          )}
        </div>

        {/* Optional Alerts */}
        {gpsHint && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#B45309]/30 bg-amber-50/85 px-4 py-2.5 text-xs font-bold text-[#92400E]">
            <Compass className="mt-0.5 size-4 shrink-0" />
            <span>{gpsHint}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/30 bg-[#FFE4E6]/85 px-4 py-2.5 text-xs font-bold text-[#881337]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Expandable Area / PIN Picker + Use Current Location */}
        {(showAreaEditor || !origin) && phase !== "detecting_gps" && (
          <form
            onSubmit={handleAreaSubmit}
            className="flex flex-col gap-2 rounded-2xl border border-white/85 bg-white/75 p-2.5 shadow-sm backdrop-blur-xl sm:flex-row sm:items-center"
          >
            <div className="relative flex flex-1 items-center">
              <MapPin className="pointer-events-none absolute left-3.5 z-10 size-4 text-[#00685F]" />
              <input
                placeholder="Enter area, city, or PIN code (e.g. Navrangpura, Ahmedabad or 380009)"
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                className="h-10 w-full rounded-full border border-slate-200/80 bg-white/90 pr-4 pl-10 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#00685F] focus:ring-2 focus:ring-[#00685F]/20 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="glass-btn-solid h-10 shrink-0 px-5 text-xs"
              >
                <Search className="size-3.5" />
                Search 30 km Area
              </button>
              <button
                type="button"
                onClick={detectLiveLocation}
                disabled={loading}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#00685F]/30 bg-[#E6F4F1]/85 px-4 text-xs font-bold text-[#003732] transition-colors hover:bg-[#E6F4F1] disabled:opacity-50"
              >
                <LocateFixed className="size-3.5 text-[#00685F]" />
                Use Current Location
              </button>
            </div>
          </form>
        )}

        {/* Row 2: Floating Pill Search Bar + Beyond 30 km Toggle Switch */}
        <div className="flex items-center gap-3 sm:gap-4">
          <form onSubmit={handleKeywordSearch} className="min-w-0 flex-1">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
              <input
                type="search"
                placeholder="Search hospitals, doctors, or specialties..."
                value={keyword}
                onChange={(e) => handleKeywordChange(e.target.value)}
                className="h-12 w-full rounded-full border border-white/95 bg-white/85 pr-10 pl-12 text-sm font-medium text-[#0F172A] shadow-md shadow-[#00685F]/8 backdrop-blur-xl placeholder:text-[#64748B] transition-all focus:border-[#00685F]/60 focus:bg-white focus:ring-2 focus:ring-[#00685F]/20 focus:outline-none sm:h-[52px] sm:text-base"
              />
              {keyword && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => handleKeywordChange("")}
                  className="absolute right-3.5 z-10 flex size-6 items-center justify-center rounded-full bg-slate-200/80 text-[#475569] transition-colors hover:bg-slate-300/80 hover:text-[#0F172A]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </form>

          {/* Compact Mode Toggle Switch for Beyond 30 km */}
          <div className="flex shrink-0 flex-col items-center gap-1">
            <span
              className={`text-center text-[10px] leading-[11px] font-extrabold tracking-wider uppercase ${
                expanded ? "text-[#00685F]" : "text-[#475569]"
              }`}
            >
              BEYOND
              <br />
              30 KM
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={expanded}
              aria-label={
                expanded
                  ? "Disable beyond 30 km search and reset to 30 km"
                  : "Enable search beyond 30 km"
              }
              onClick={() => handleToggleExpand(!expanded)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#00685F] focus-visible:outline-none ${
                expanded ? "bg-[#00685F]" : "bg-slate-300/90"
              }`}
            >
              <span
                className={`inline-block size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  expanded ? "translate-x-5.5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Row 3: Horizontal Category Strip with Tiny Outline Icons & Active Underline */}
        <div className="border-b border-slate-300/50">
          <div
            role="tablist"
            aria-label="Hospital specialties"
            className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-8"
          >
            {MEDICAL_CATEGORIES.map((category) => {
              const Icon = category.icon;
              const isActive = specialty === category.value;
              return (
                <button
                  key={category.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSpecialtyClick(category.value)}
                  className={`group relative flex shrink-0 cursor-pointer flex-col items-center gap-1.5 px-1 pt-1 pb-3 transition-colors focus-visible:outline-none ${
                    isActive
                      ? "text-[#0F172A]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon
                    strokeWidth={isActive ? 2.1 : 1.6}
                    className={`size-6 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                      isActive
                        ? "text-[#00685F]"
                        : "text-[#334155] group-hover:text-[#00685F]"
                    }`}
                  />
                  <span
                    className={`text-xs whitespace-nowrap ${
                      isActive
                        ? "font-extrabold text-[#0F172A]"
                        : "font-medium text-[#475569]"
                    }`}
                  >
                    {category.label}
                  </span>
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-full bg-[#00685F]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {loading || phase === "detecting_gps" ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="glass-card h-60 animate-pulse" />
          ))}
        </div>
      ) : origin && hospitals.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <Building2 className="size-5" />
          </div>
          <h3 className="text-base font-bold text-[#0F172A]">
            {expanded
              ? "No Connected Hospitals Match Your Filter"
              : `No Connected Hospitals Within 30 km of ${origin.label}`}
          </h3>
          <p className="max-w-md text-sm text-[#475569]">
            {expanded
              ? "Try clearing your specialty or search filter."
              : `We found ${totalNetwork} approved hospital(s) in the broader network. Toggle Beyond 30 km above to view the nearest connected hospitals.`}
          </p>
          {!expanded && totalNetwork > 0 && (
            <button
              type="button"
              onClick={() => handleToggleExpand(true)}
              className="glass-btn-primary mt-1 px-5 py-2.5 text-sm"
            >
              Expand Search Beyond 30 km
            </button>
          )}
        </div>
      ) : origin ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {hospitals.map((hospital) => (
            <article
              key={hospital.id}
              className="glass-card flex h-full flex-col justify-between gap-5 p-6 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/50"
            >
              <div className="flex flex-col gap-4">
                <header className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <h3 className="truncate text-xl font-bold text-[#0F172A]">
                      {hospital.name}
                    </h3>
                    <p className="flex items-center gap-1 text-sm text-[#475569]">
                      <MapPin className="size-4 shrink-0 text-[#00685F]" />
                      <span className="truncate">
                        {hospital.area}, {hospital.city} {hospital.postalCode}
                      </span>
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-medium tabular-nums backdrop-blur-md ${
                      hospital.withinDefaultRadius
                        ? "border-white/85 bg-[#E6F4F1]/80 text-[#003732]"
                        : "border-[#B45309]/30 bg-amber-50/85 text-[#92400E]"
                    }`}
                  >
                    {hospital.distanceKm} km
                  </span>
                </header>

                {hospital.description && (
                  <p className="line-clamp-2 text-sm leading-relaxed text-[#475569]">
                    {hospital.description}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {hospital.specialties.slice(0, 4).map((spec) => (
                    <span
                      key={spec}
                      className="rounded-full border border-white/80 bg-white/50 px-3 py-1 text-xs font-bold text-[#475569]"
                    >
                      {spec}
                    </span>
                  ))}
                  {hospital.specialties.length > 4 && (
                    <span className="rounded-full border border-white/80 bg-white/40 px-3 py-1 text-xs font-bold text-[#64748B]">
                      +{hospital.specialties.length - 4} more
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <Stethoscope className="size-3.5 text-[#00685F]" />
                      Doctors
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#0F172A]">
                      {hospital.doctorCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="flex items-center gap-1 text-xs font-bold text-[#475569]">
                      <BedDouble className="size-3.5 text-[#00685F]" />
                      Open Beds
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#003732]">
                      {hospital.availableBedsCount}/{hospital.totalBedsCount}
                    </span>
                  </div>
                  <div className="glass-inset flex flex-col gap-1 p-3">
                    <span className="text-xs font-bold text-[#475569]">
                      Beds From
                    </span>
                    <span className="text-base font-bold tabular-nums text-[#0F172A]">
                      {hospital.startingBedPrice !== null
                        ? `₹${hospital.startingBedPrice}`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/70 pt-4">
                <span className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#475569]">
                  <Phone className="size-3.5 text-[#00685F]" />
                  {hospital.phone}
                </span>
                <Link
                  href={`/patient/hospitals/${hospital.id}`}
                  className="glass-btn-primary px-5 py-2.5 text-sm"
                >
                  <span>Book Doctor / Bed</span>
                  <ArrowRight className="size-4" />
                </Link>
              </footer>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
