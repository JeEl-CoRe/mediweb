import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { geocodeAddress } from "@/lib/geo";

export async function GET(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`geocode:${ip}`, 30, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many address lookups. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  if (query.length < 3) {
    return NextResponse.json(
      { error: "Enter at least 3 characters to locate an address" },
      { status: 400 }
    );
  }

  const result = await geocodeAddress(query);
  if (!result) {
    return NextResponse.json(
      {
        error:
          "Address could not be resolved automatically. You can enter coordinates manually.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json(result, { status: 200 });
}
