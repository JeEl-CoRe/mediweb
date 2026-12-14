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
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
        setErrorMessage("Enter an area, city, or PIN code (at least 2 characters).");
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

  function handleKeywordSearch(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (origin) {
      void fetchByCoordinates(origin.latitude, origin.longitude, {
        expand: expanded,
        specialty,
        q: keyword,
      });
    }
  }

  return (
    <div className="space-y-5">
      {/* Live Location & Search Control Panel */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-5 ring-0">
        <CardContent className="space-y-4 px-5">
          {/* Top Location Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
                {phase === "detecting_gps" ? (
                  <RefreshCw className="size-4 animate-spin" />
                ) : (
                  <LocateFixed className="size-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-copy-primary">
                    {phase === "detecting_gps"
                      ? "Detecting your live location..."
                      : origin
                        ? origin.label
                        : "Set Your Location to Start 30 km Search"}
                  </span>
                  {origin && (
                    <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] font-medium text-brand">
                      {origin.source === "gps" ? "LIVE GPS" : "AREA SEARCH"} ·{" "}
                      {expanded ? "ALL DISTANCES" : "WITHIN 30 KM"}
                    </span>
                  )}
                </div>
                <p className="text-xs text-copy-muted">
                  {phase === "detecting_gps"
                    ? "Allow browser location access to instantly discover approved hospitals within 30 km."
                    : origin
                      ? `Showing ${hospitals.length} approved connected hospital(s) nearest to you (${totalNetwork} total in network).`
                      : "Enter your neighborhood, city, or PIN code — or allow live GPS."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {origin && phase === "ready" && (
                <LiveSyncBadge
                  isSyncing={isSyncing}
                  lastSyncedAt={lastSyncedAt}
                  onSyncNow={syncNow}
                  label="Live Beds"
                />
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={detectLiveLocation}
                disabled={phase === "detecting_gps" || loading}
                className="h-8 rounded-xl border-brand/40 bg-accent-dim px-3 text-xs font-medium text-brand hover:bg-brand/20"
              >
                <LocateFixed className="size-3.5" />
                {origin?.source === "gps" ? "Refresh GPS" : "Use Live GPS"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAreaEditor((v) => !v)}
                className="h-8 rounded-xl border-surface-border bg-elevated px-3 text-xs text-copy-secondary hover:text-copy-primary"
              >
                <MapPin className="size-3.5" />
                {showAreaEditor ? "Close Area Search" : "Change Area"}
              </Button>
            </div>
          </div>

          {gpsHint && (
            <div className="flex items-start gap-2 rounded-xl border border-state-warning/40 bg-state-warning/10 px-3.5 py-2.5 text-xs text-state-warning">
              <Compass className="mt-0.5 size-4 shrink-0" />
              <span>{gpsHint}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-state-error/40 bg-state-error/10 px-3.5 py-2.5 text-xs text-state-error"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Manual Area / PIN Fallback or Change Area Form */}
          {(showAreaEditor || !origin) && phase !== "detecting_gps" && (
            <form
              onSubmit={handleAreaSubmit}
              className="flex flex-col gap-2 rounded-xl border border-surface-border bg-elevated/70 p-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
                <Input
                  placeholder="Enter area, city, or PIN code (e.g. Navrangpura, Ahmedabad or 380009)"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  className="h-9 rounded-xl border-surface-border bg-surface pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
              >
                <Search className="size-3.5" />
                Search 30 km Area
              </Button>
            </form>
          )}

          {/* Filter Row: Keyword + Specialty Chips + Expand Toggle */}
          {origin && (
            <div className="space-y-3 border-t border-surface-border pt-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <form
                  onSubmit={handleKeywordSearch}
                  className="flex flex-1 gap-2 sm:max-w-md"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                    <Input
                      placeholder="Filter by hospital name or specialty..."
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      className="h-9 rounded-xl border-surface-border bg-elevated pl-9 text-xs text-copy-primary placeholder:text-copy-faint"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    className="h-9 rounded-xl border-surface-border bg-elevated px-3 text-xs text-copy-secondary"
                  >
                    Filter
                  </Button>
                </form>

                <button
                  type="button"
                  onClick={() => handleToggleExpand(!expanded)}
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                    expanded
                      ? "border-state-warning/50 bg-state-warning/10 text-state-warning"
                      : "border-surface-border bg-elevated text-copy-secondary hover:border-brand/40 hover:text-brand"
                  }`}
                >
                  <Compass className="size-3.5" />
                  {expanded
                    ? "Showing Beyond 30 km (Click to Reset to 30 km)"
                    : "Search Beyond 30 km"}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SPECIALTY_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSpecialtyClick(chip)}
                    className={`rounded-xl border px-3 py-1 text-xs font-medium transition-colors ${
                      specialty === chip
                        ? "border-brand bg-accent-dim text-brand"
                        : "border-surface-border bg-elevated text-copy-muted hover:text-copy-primary"
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results Grid */}
      {loading || phase === "detecting_gps" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-52 animate-pulse rounded-2xl border border-surface-border bg-surface"
            />
          ))}
        </div>
      ) : origin && hospitals.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-10 text-center ring-0">
          <CardContent className="mx-auto max-w-md space-y-3 px-6">
            <div className="mx-auto flex size-11 items-center justify-center rounded-2xl border border-surface-border bg-elevated text-copy-muted">
              <Building2 className="size-5" />
            </div>
            <h2 className="text-base font-semibold text-copy-primary">
              {expanded
                ? "No Connected Hospitals Match Your Filter"
                : `No Connected Hospitals Within 30 km of ${origin.label}`}
            </h2>
            <p className="text-xs text-copy-muted">
              {expanded
                ? "Try clearing your specialty or search filter."
                : `We found ${totalNetwork} approved hospital(s) in the broader network. You can expand beyond 30 km to see the nearest connected hospitals.`}
            </p>
            {!expanded && totalNetwork > 0 && (
              <Button
                type="button"
                onClick={() => handleToggleExpand(true)}
                className="h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90"
              >
                Expand Search Beyond 30 km
              </Button>
            )}
          </CardContent>
        </Card>
      ) : origin ? (
        <div className="grid gap-4 md:grid-cols-2">
          {hospitals.map((hospital) => (
            <Card
              key={hospital.id}
              className="group flex flex-col justify-between rounded-2xl border border-surface-border bg-surface py-5 ring-0 transition-colors hover:border-brand/50"
            >
              <CardContent className="flex flex-1 flex-col justify-between space-y-4 px-5">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-copy-primary group-hover:text-brand">
                        {hospital.name}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-copy-muted">
                        <MapPin className="size-3.5 shrink-0 text-brand" />
                        <span className="truncate">
                          {hospital.area}, {hospital.city} {hospital.postalCode}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-xl border px-2.5 py-1 font-mono text-xs font-semibold ${
                        hospital.withinDefaultRadius
                          ? "border-brand/30 bg-accent-dim text-brand"
                          : "border-state-warning/40 bg-state-warning/10 text-state-warning"
                      }`}
                    >
                      {hospital.distanceKm} km
                    </span>
                  </div>

                  {hospital.description && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-copy-muted">
                      {hospital.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {hospital.specialties.slice(0, 4).map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg border border-surface-border bg-elevated px-2 py-0.5 text-[11px] text-copy-secondary"
                      >
                        {spec}
                      </span>
                    ))}
                    {hospital.specialties.length > 4 && (
                      <span className="rounded-lg bg-elevated px-2 py-0.5 text-[11px] text-copy-muted">
                        +{hospital.specialties.length - 4} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-3 border-t border-surface-border pt-3">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                      <p className="flex items-center gap-1 text-[10px] text-copy-muted">
                        <Stethoscope className="size-3 text-brand" />
                        Doctors
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-copy-primary">
                        {hospital.doctorCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                      <p className="flex items-center gap-1 text-[10px] text-copy-muted">
                        <BedDouble className="size-3 text-state-success" />
                        Open Beds
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-state-success">
                        {hospital.availableBedsCount}/{hospital.totalBedsCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-surface-border bg-elevated px-2.5 py-2">
                      <p className="text-[10px] text-copy-muted">Beds From</p>
                      <p className="mt-0.5 font-mono font-semibold text-brand">
                        {hospital.startingBedPrice !== null
                          ? `₹${hospital.startingBedPrice}`
                          : "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 font-mono text-[11px] text-copy-muted">
                      <Phone className="size-3" />
                      {hospital.phone}
                    </span>
                    <Link
                      href={`/patient/hospitals/${hospital.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-brand/90"
                    >
                      Book Doctor / Bed
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
