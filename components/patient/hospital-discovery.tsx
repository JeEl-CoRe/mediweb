"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  Building2,
  Compass,
  LocateFixed,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Stethoscope,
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

const SPECIALTY_CHIPS = [
  "All",
  "Cardiology",
  "Emergency",
  "General Medicine",
  "Orthopedics",
  "Neurology",
  "Pediatrics",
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
      opts: { expand?: boolean; specialty?: string; q?: string } = {}
    ): Promise<void> => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
        });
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

        setOrigin(data.origin);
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
      });
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="editorial-heading">Discover Hospitals</h2>
          <p className="text-sm text-[#475569]">
            Search approved connected hospitals near you and book a doctor
            consultation or bed.
          </p>
        </div>
        {origin && phase === "ready" && (
          <LiveSyncBadge
            isSyncing={isSyncing}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
            label="Live Beds"
          />
        )}
      </div>

      {/* Stitch Clear-Glass Location & Search Filter Container */}
      <div className="glass-card flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#00685F]/30 bg-[#00685F]/15 text-[#003732] backdrop-blur-md">
              {phase === "detecting_gps" ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <LocateFixed className="size-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-[#0F172A]">
                  {phase === "detecting_gps"
                    ? "Detecting your live location..."
                    : origin
                      ? origin.label
                      : "Set Your Location to Start 30 km Search"}
                </span>
                {origin && (
                  <span className="rounded-full border border-white/85 bg-[#E6F4F1]/80 px-3 py-0.5 text-xs font-bold text-[#003732]">
                    {origin.source === "gps" ? "Live GPS" : "Area Search"} ·{" "}
                    {expanded ? "All Distances" : "Within 30 km"}
                  </span>
                )}
              </div>
              <p className="text-sm text-[#475569]">
                {phase === "detecting_gps"
                  ? "Allow browser location access to instantly discover approved hospitals within 30 km."
                  : origin
                    ? `Showing ${hospitals.length} approved connected hospital(s) near you (${totalNetwork} total in network)`
                    : "Enter your neighborhood, city, or PIN code — or allow live GPS."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={detectLiveLocation}
              disabled={phase === "detecting_gps" || loading}
              className="glass-btn-primary px-4 py-2 text-xs"
            >
              <LocateFixed className="size-3.5" />
              {origin?.source === "gps" ? "Refresh GPS" : "Use Live GPS"}
            </button>
            <button
              type="button"
              onClick={() => setShowAreaEditor((v) => !v)}
              className="glass-btn-secondary px-4 py-2 text-xs"
            >
              <MapPin className="size-3.5" />
              {showAreaEditor ? "Close Area Search" : "Change Area"}
            </button>
          </div>
        </div>

        {gpsHint && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#B45309]/30 bg-amber-50/80 px-4 py-3 text-xs font-bold text-[#92400E]">
            <Compass className="mt-0.5 size-4 shrink-0" />
            <span>{gpsHint}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/30 bg-[#FFE4E6]/80 px-4 py-3 text-xs font-bold text-[#881337]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Manual Area / PIN Fallback or Change Area Form */}
        {(showAreaEditor || !origin) && phase !== "detecting_gps" && (
          <form
            onSubmit={handleAreaSubmit}
            className="glass-inset flex flex-col gap-2.5 p-3 sm:flex-row"
          >
            <div className="relative flex flex-1 items-center">
              <MapPin className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
              <input
                placeholder="Enter area, city, or PIN code (e.g. Navrangpura, Ahmedabad or 380009)"
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
                className="glass-input h-10 w-full rounded-full pr-4 pl-10 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="glass-btn-primary h-10 px-5 text-xs"
            >
              <Search className="size-3.5" />
              Search 30 km Area
            </button>
          </form>
        )}

        {/* Search Input + Expand Toggle + Specialty Chips */}
        {origin && (
          <div className="space-y-4 border-t border-white/70 pt-4">
            <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
              <form onSubmit={handleKeywordSearch} className="md:col-span-9">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-4 size-4 text-[#475569]" />
                  <input
                    type="search"
                    placeholder="Search by hospital name or specialty..."
                    value={keyword}
                    onChange={(e) => handleKeywordChange(e.target.value)}
                    className="glass-input h-11 w-full rounded-full pr-4 pl-10 text-sm"
                  />
                </div>
              </form>

              <button
                type="button"
                onClick={() => handleToggleExpand(!expanded)}
                className={`h-11 md:col-span-3 ${
                  expanded
                    ? "inline-flex items-center justify-center gap-2 rounded-full border border-[#B45309]/40 bg-amber-50/85 px-4 text-xs font-bold text-[#92400E] shadow-sm transition-colors"
                    : "glass-btn-secondary px-4 text-xs"
                }`}
              >
                <Compass className="size-4 shrink-0" />
                <span className="truncate">
                  {expanded ? "Reset to 30 km" : "Search Beyond 30 km"}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {SPECIALTY_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSpecialtyClick(chip)}
                  className={`px-3.5 py-1.5 text-xs ${
                    specialty === chip ? "glass-pill-active" : "glass-pill-idle"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}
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
              : `We found ${totalNetwork} approved hospital(s) in the broader network. Expand beyond 30 km to view the nearest connected hospitals.`}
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
