# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 5 — Live-Location 30 km Hospital Discovery & Patient Booking (Completed) -> Ready for Phase 6 (`06-receptionist-workflow.md`)

## Current Goal

- Live-location-first 30 km connected hospital discovery, hospital detail (doctors & bed pricing), doctor/bed appointment booking (`APT-...`), and My Appointments complete; ready for Phase 6 (Receptionist triage, bed status sync, patient history, and report/prescription upload).

## Completed

- `01-design-system.md` — Configured `shadcn/ui` (`base-nova` style), installed `Button`, `Card`, `Dialog`, `Input`, `Tabs`, `Textarea`, `ScrollArea`, and `lucide-react`, verified `lib/utils.ts` (`cn()`), and applied dark-only CSS custom property tokens in `app/globals.css` and `app/layout.tsx`.
- **Phase 0 — Context Alignment & Master Plan** — Synced `CONTEXT/Project-overview.md`, `CONTEXT/achitecture-context.md`, and `CONTEXT/code-standars.md` with the approved HMS architecture, added `CONTEXT/implementation-plan.md`, and wrote `CONTEXT/feature-specs/02-database-schema.md`.
- `02-database-schema.md` — Pinned Prisma `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `dotenv`, dev `tsx` + `@types/pg`), created `prisma.config.ts`, `.env.example`, full 8-enum / 15-model `prisma/schema.prisma`, hot-reload-safe `lib/db.ts` singleton, and idempotent `prisma/seed.ts`. Started local PostgreSQL via `npx prisma dev --name mediweb --detach`, applied `20261213094025_init`, and verified seed idempotency across two consecutive runs.
- `03-auth-and-strict-rbac.md` — Installed `zod`, implemented custom from-scratch auth (`lib/auth/*`, `lib/validators/auth.ts`, `proxy.ts`), auth & Google/Facebook OAuth2 API routes (`app/api/auth/**`), unified dark-theme landing + Sign In / Create Account page (`app/page.tsx`), `/forgot-password`, `/reset-password`, `/unauthorized`, and 4 strictly role-locked portal layouts & starter pages. Removed GitHub OAuth completely via migration `20261213131500_remove_github_oauth`.
- `04-portal-shells-and-navigation.md` — Built `lib/geo.ts` (Haversine `30 km` distance, bounding box, OpenStreetMap Nominatim geocoder), `lib/validators/hospital.ts`, `lib/services/hospital-connect.ts`, `POST /api/hospitals/connect`, `GET /api/hospitals/geocode`, and `/connect-hospital` onboarding UI. Upgraded all 4 role layouts with `PortalShell` + `AuthenticatedPortalLayout`, live DB KPI dashboards, `/receptionist/hospital` view, and all role-locked sub-routes.
- `04b-hospital-verification-and-reviewer.md` — Applied migration `20261214093000_hospital_verification_and_internal_roles` adding `REVIEWER` & `ADMIN` roles, `HospitalApprovalStatus`, `User.username`, and `HospitalLicenseDocument` (`imageData Bytes`). Added hidden internal handler logins (`/me.reviewer`, `/me.admin`, passwords stored only in `.env`, never shown on public UI or signup), magic-byte `<= 5 MB` license image validator, `/reviewer` & `/admin` portals with full-size license photo viewer, and atomic Prisma `$transaction` auto-deletion of license photos on BOTH Approve and Reject.
- `05-patient-hospital-discovery-and-booking.md` — Added `reverseGeocodeCoordinates()` to `lib/geo.ts`, built `lib/services/patient-discovery.ts` (`GET /api/hospitals/nearby`, `GET /api/hospitals/[id]`) querying only `APPROVED` + `isConnected: true` hospitals within `30 km` (with `expand=true` beyond-30 km support), built `lib/validators/appointment.ts` & `lib/services/patient-appointments.ts` (`GET/POST /api/appointments`, `PATCH /api/appointments/[id]/cancel`) with atomic `APT-YYYY-XXXX` issuance & strict `patientId` IDOR protection, built the live-location-first `/patient` discovery UI, `/patient/hospitals/[id]` Doctor/Bed booking tabs & modals, `/patient/appointments` tracker, and added Receptionist-managed bed pricing & availability (`/receptionist/beds`, `GET/POST /api/receptionist/beds`, `PATCH /api/receptionist/beds/[id]`) strictly scoped to the receptionist's hospital so updated per-day bed prices and statuses reflect immediately across the Patient portal.

## In Progress

- None.

## Next Up

- `06-receptionist-workflow.md` — Receptionist hospital-scoped appointment triage (Accept / Reject / Cancel / Status updates syncing live to Patient & Doctor + automatic Bed `OCCUPIED`/`AVAILABLE` state updates), hospital patient directory & history viewer, and scanned prescription / medical report uploads (Vercel Blob with local dev upload fallback).

## Open Questions

- None currently blocking Phase 6.

## Architecture Decisions

- Dark-only theme tokens from `CONTEXT/ui-context.md` are defined in `:root` and `.dark` inside `app/globals.css`, mapped to Tailwind utilities via `@theme inline` (`bg-base`, `bg-surface`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.), and bound to `shadcn/ui` semantic CSS variables so `components/ui/*` remain unmodified.
- `lib/utils.ts` re-exports `cn` from the `cn` package installed by `shadcn@4.24.1` (`clsx` + `tailwind-merge` compatible class merging).
- **Custom Authentication from Scratch**: PostgreSQL `User`, `Session`, `OAuthAccount`, and `PasswordResetToken` models using async `scrypt` password hashing (`salt:hash` hex format) + `timingSafeEqual` + constant-time dummy verification on unknown emails, HMAC-SHA256 signed `HttpOnly` `hmc_session` cookies backed by SHA-256 hashed DB tokens, sliding-window rate limiting, same-origin CSRF checks, and from-scratch Google (PKCE S256) and Facebook OAuth2 flows.
- **4-Layer Strict RBAC + Hidden Internal Roles**: Enforced via `proxy.ts`, Server Layout `AuthenticatedPortalLayout` / `requireRole()` (with `await io()` + `<Suspense>`), API `requireApiRole()` + Zod validation, and Prisma service-layer `userId`/`hospitalId` scoping. Internal `REVIEWER` (`/me.reviewer` -> `/reviewer`) and `ADMIN` (`/me.admin` -> `/admin`) roles are excluded from public UI and signup, with passwords kept strictly in gitignored `.env`.
- **Manual Hospital License Verification & Ephemeral Photo Purge**: `/connect-hospital` saves hospitals as `PENDING_REVIEW` (`isConnected: false`, zero invite codes) with a magic-byte-verified JPEG/PNG/WebP license photo (`<= 5 MB`) in `HospitalLicenseDocument`. Approving or rejecting via `/api/reviewer/hospitals/[id]/decision` atomically deletes `HospitalLicenseDocument` in the same Prisma `$transaction` so PostgreSQL never accumulates images.
- **Live-Location-First 30 km Connected Hospital Search**: `/patient` automatically requests browser live GPS first, reverse-geocodes a readable area label via OpenStreetMap Nominatim (`lib/geo.ts`), and filters `APPROVED` + `isConnected: true` hospitals by bounding-box + Haversine distance (`<= 30 km` sorted nearest-first), with seamless manual Area/PIN fallback and an optional expand-beyond-30 km toggle.
- **Database & Prisma 7.10.1 Setup**: Uses Prisma `7.10.1` with `prisma.config.ts`, `provider = "prisma-client"` generated into `lib/generated/prisma` (gitignored and ESLint-ignored), and `PrismaPg` (`@prisma/adapter-pg` + `pg`) in `lib/db.ts`. Local development uses `npx prisma dev --name mediweb --detach` (`localhost:51214`), keeping migrations 100% standard PostgreSQL for drop-in Docker (`postgres:16-alpine`) or managed Postgres in production.
- **Storage**: Local PostgreSQL for development + Vercel Blob in production with a local filesystem upload fallback in development; PostgreSQL stores URLs and metadata only (except ephemeral `HospitalLicenseDocument` images deleted upon review).

## Session Notes

- `01-design-system.md` through `04b-hospital-verification-and-reviewer.md` all verified and completed.
- `05-patient-hospital-discovery-and-booking.md` implemented and verified:
  - Static: `npx --no-install tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` (41/41 routes + `Proxy (Middleware)`) all passed.
  - Live Integration, 30 km Boundary & IDOR Suite (5/5 passed): non-patient `403` checks, live GPS reverse-geocoding (`"Kochrab, Ahmedabad"`) + 30 km radius filtering excluding Nadiad (`47.4 km`) & unapproved `PENDING_REVIEW` hospitals, `expand=true` showing Nadiad while still excluding `PENDING_REVIEW`, Doctor & Bed bookings issuing unique `APT-...` tokens (`PENDING`), cross-hospital doctor rejection (`400`), and strict single-patient IDOR verification (`Patient B` sees `0` of `Patient A`'s bookings and receives `404` attempting cancel).
