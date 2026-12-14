Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're building the full dark-theme portal navigation shells for all 4 strictly isolated roles and the Hospital Connect onboarding flow with OpenStreetMap Nominatim geocoding and automatic staff invite code generation.

## 1. Geocoding & Distance Utilities (`lib/geo.ts`)
- Export `DEFAULT_SEARCH_RADIUS_KM = 30`.
- `calculateDistanceKm(lat1, lng1, lat2, lng2)` — exact Haversine distance in kilometers.
- `getBoundingBox(lat, lng, radiusKm)` — latitude/longitude bounding box for fast SQL/Prisma pre-filtering.
- `geocodeAddress(query)` — queries free OpenStreetMap Nominatim (with proper `User-Agent` header and timeout) returning `{ latitude, longitude, displayName } | null` without throwing on transient network failures.

## 2. Hospital Connect Onboarding (`lib/validators/hospital.ts`, `lib/services/hospital-connect.ts`, `app/api/hospitals/`)
- `GET /api/hospitals/geocode?q=...` — Rate-limited address verification helper for live coordinate preview.
- `POST /api/hospitals/connect` — Same-origin CSRF check, rate limiting, Zod validation (`connectHospitalSchema`), Nominatim geocoding with full-address -> area/city fallback and manual coordinate fallback, then atomically inside a Prisma `$transaction`:
  - Creates connected `Hospital` (`isConnected: true`) with unique slug.
  - Creates initial `Bed` inventory (`GENERAL`, `SEMI_PRIVATE`, `PRIVATE`, `ICU`, `EMERGENCY`) with per-day pricing.
  - Generates 3 active role-scoped `HospitalInviteCode` records (`DOCTOR`, `RECEPTIONIST`, `PHARMACY`).
- `/connect-hospital` (`app/connect-hospital/page.tsx` + `components/hospital/connect-hospital-form.tsx`) — Public dark-theme onboarding flow linked from the landing page header (`/`), showing hospital details, address geocoding preview + manual lat/lng fallback, editable bed inventory, and a confirmation card with 1-click copy buttons for all 3 generated staff invite codes.

## 3. Shared Portal Navigation Shell & Role Sub-Routes (`components/layout/`, `lib/navigation/portal-nav.ts`)
- `PortalShell` (`components/layout/portal-shell.tsx`) — Responsive dark technical sidebar (desktop fixed + mobile drawer) and top bar displaying verified user identity, role badge, hospital affiliation, and `Sign Out`.
- `AuthenticatedPortalLayout` (`components/layout/authenticated-portal-layout.tsx`) — Enforces Layer 2 `requireRole(requiredRole)` inside `<Suspense>` and wraps children in `PortalShell`.
- Role-isolated navigation & live DB overview dashboards + sub-routes:
  - **Patient (`/patient`):** Discover Hospitals (`30 km`), `/patient/appointments`, `/patient/records`, `/patient/prescriptions`
  - **Doctor (`/doctor`):** Appointments, `/doctor/patients`, `/doctor/prescriptions`
  - **Receptionist (`/receptionist`):** Appointment Queue, `/receptionist/patients`, `/receptionist/prescriptions`, `/receptionist/hospital` (displays live hospital info, bed summary, and active invite codes with copy buttons)
  - **Pharmacy (`/pharmacy`):** Medicine Queue, `/pharmacy/history`

### Check when done
- `POST /api/hospitals/connect` creates a connected hospital, beds, and 3 invite codes; a generated invite code registers a staff user bound strictly to that new hospital.
- Cross-role access to all new sub-routes (e.g., Patient -> `/doctor/prescriptions`, `/receptionist/hospital`, `/pharmacy/history`) is strictly blocked by `proxy.ts` and layout guards.
- `npx --no-install tsc --noEmit`, `npm run lint`, and `npm run build` all pass cleanly.
- `CONTEXT/progress-tracker.md` and `CONTEXT/implementation-plan.md` updated.
