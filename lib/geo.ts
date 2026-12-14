export const DEFAULT_SEARCH_RADIUS_KM = 30;

const EARTH_RADIUS_KM = 6371;

export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface GeocodedResult extends GeoCoordinates {
  displayName: string;
}

export interface GeoBoundingBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

/**
 * Returns an approximate latitude/longitude bounding box for fast DB pre-filtering.
 */
export function getBoundingBox(
  latitude: number,
  longitude: number,
  radiusKm: number = DEFAULT_SEARCH_RADIUS_KM
): GeoBoundingBox {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(0.01, Math.cos(toRadians(latitude)));
  const lngDelta = radiusKm / (111.32 * cosLat);

  return {
    minLat: Math.max(-90, latitude - latDelta),
    maxLat: Math.min(90, latitude + latDelta),
    minLng: Math.max(-180, longitude - lngDelta),
    maxLng: Math.min(180, longitude + lngDelta),
  };
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  display_name?: string;
}

/**
 * Geocodes a free-text address or area via OpenStreetMap Nominatim (free, no API key).
 * Returns null if the address cannot be resolved or the request times out.
 */
export async function geocodeAddress(
  query: string
): Promise<GeocodedResult | null> {
  const cleaned = query.trim();
  if (cleaned.length < 3) return null;

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", cleaned);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json",
        "User-Agent": "MediWeb-HMC/1.0 (hospital-onboarding)",
      },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });

    if (!response.ok) return null;

    const results = (await response.json()) as NominatimItem[];
    const first = results[0];
    if (!first?.lat || !first?.lon) return null;

    const latitude = Number(first.lat);
    const longitude = Number(first.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    return {
      latitude: Math.round(latitude * 1_000_000) / 1_000_000,
      longitude: Math.round(longitude * 1_000_000) / 1_000_000,
      displayName: first.display_name ?? cleaned,
    };
  } catch {
    return null;
  }
}
