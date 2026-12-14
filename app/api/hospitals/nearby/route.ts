import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/guards";
import {
  DEFAULT_SEARCH_RADIUS_KM,
  geocodeAddress,
  reverseGeocodeCoordinates,
} from "@/lib/geo";
import { findNearbyConnectedHospitals } from "@/lib/services/patient-discovery";

export async function GET(request: Request): Promise<NextResponse> {
  const guard = await requireApiRole(["PATIENT"]);
  if (!guard.ok) return guard.response;

  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get("lat");
  const rawLng = searchParams.get("lng");
  const area = (searchParams.get("area") ?? "").trim();
  const expand = searchParams.get("expand") === "true";
  const specialty = (searchParams.get("specialty") ?? "").trim();
  const query = (searchParams.get("q") ?? "").trim();

  let latitude: number;
  let longitude: number;
  let originLabel: string;
  let locationSource: "gps" | "area";

  if (rawLat !== null && rawLng !== null && rawLat !== "" && rawLng !== "") {
    const parsedLat = Number(rawLat);
    const parsedLng = Number(rawLng);
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLng) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180
    ) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates provided." },
        { status: 400 }
      );
    }

    latitude = parsedLat;
    longitude = parsedLng;
    locationSource = "gps";
    const skipReverse = searchParams.get("skipReverse") === "true";
    originLabel = skipReverse
      ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
      : await reverseGeocodeCoordinates(latitude, longitude);
  } else if (area.length >= 2) {
    const geocoded = await geocodeAddress(area);
    if (!geocoded) {
      return NextResponse.json(
        {
          error: `Could not locate "${area}". Try adding city or PIN code, or use Live GPS.`,
        },
        { status: 404 }
      );
    }

    latitude = geocoded.latitude;
    longitude = geocoded.longitude;
    locationSource = "area";
    originLabel = geocoded.displayName.split(",").slice(0, 2).join(", ").trim();
  } else {
    return NextResponse.json(
      {
        error:
          "Provide live GPS coordinates (lat, lng) or an area/city/PIN code to start 30 km search.",
      },
      { status: 400 }
    );
  }

  const { hospitals, totalApprovedNetwork } =
    await findNearbyConnectedHospitals({
      latitude,
      longitude,
      radiusKm: DEFAULT_SEARCH_RADIUS_KM,
      expand,
      specialty,
      query,
    });

  return NextResponse.json(
    {
      origin: {
        latitude,
        longitude,
        label: originLabel,
        source: locationSource,
      },
      radiusKm: DEFAULT_SEARCH_RADIUS_KM,
      expanded: expand,
      totalApprovedNetwork,
      count: hospitals.length,
      hospitals,
    },
    { status: 200 }
  );
}
