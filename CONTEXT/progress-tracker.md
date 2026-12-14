# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 4.5 — Manual Hospital License Verification & Hidden Reviewer/Admin Portals (Completed) -> Ready for Phase 5 (`05-patient-hospital-discovery-and-booking.md`)

## Current Goal

- Hospital onboarding now requires a license photo verified manually by `/me.reviewer` (or `/me.admin`) with automatic PostgreSQL photo deletion on both Approve and Reject; ready for Phase 5 (30 km nearby hospital discovery & booking).

## Completed

- `01-design-system.md` — Configured `shadcn/ui` (`base-nova` style), installed `Button`, `Card`, `Dialog`, `Input`, `Tabs`, `Textarea`, `ScrollArea`, and `lucide-react`, verified `lib/utils.ts` (`cn()`), and applied dark-only CSS custom property tokens in `app/globals.css` and `app/layout.tsx`.
- **Phase 0 — Context Alignment & Master Plan** — Synced `CONTEXT/Project-overview.md`, `CONTEXT/achitecture-context.md`, and `CONTEXT/code-standars.md` with the approved HMS architecture, added `CONTEXT/implementation-plan.md`, and wrote `CONTEXT/feature-specs/02-database-schema.md`.
- `02-database-schema.md` — Pinned Prisma `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `dotenv`, dev `tsx` + `@types/pg`), created `prisma.config.ts`, `.env.example`, full 8-enum / 15-model `prisma/schema.prisma`, hot-reload-safe `lib/db.ts` singleton, and idempotent `prisma/seed.ts`. Started local PostgreSQL via `npx prisma dev --name mediweb --detach`, applied `20261213094025_init`, and verified seed idempotency across two consecutive runs.
- `03-auth-and-strict-rbac.md` — Installed `zod`, implemented custom from-scratch auth (`lib/auth/*`, `lib/validators/auth.ts`, `proxy.ts`), auth & Google/Facebook OAuth2 API routes (`app/api/auth/**`), unified dark-theme landing + Sign In / Create Account page (`app/page.tsx`), `/forgot-password`, `/reset-password`, `/unauthorized`, and 4 strictly role-locked portal layouts & starter pages. Removed GitHub OAuth completely via migration `20261213131500_remove_github_oauth`.
- `04-portal-shells-and-navigation.md` — Built `lib/geo.ts` (Haversine `30 km` distance, bounding box, OpenStreetMap Nominatim geocoder), `lib/validators/hospital.ts`, `lib/services/hospital-connect.ts`, `POST /api/hospitals/connect`, `GET /api/hospitals/geocode`, and `/connect-hospital` onboarding UI. Upgraded all 4 role layouts with `PortalShell` + `AuthenticatedPortalLayout`, live DB KPI dashboards, `/receptionist/hospital` view, and all role-locked sub-routes.
- `04b-hospital-verification-and-reviewer.md` — Applied migration `20261214093000_hospital_verification_and_internal_roles` adding `REVIEWER` & `ADMIN` roles, `HospitalApprovalStatus`, `User.username`, and `HospitalLicenseDocument` (`imageData Bytes`). Added hidden internal handler logins (`/me.reviewer`, `/me.admin`, passwords stored only in `.env`, never shown on public UI or signup), magic-byte `<= 5 MB` license image validator, `/reviewer` & `/admin` portals with full-size license photo viewer, and atomic Prisma `$transaction` auto-deletion of license photos on BOTH Approve and Reject.

## In Progress

- None.

## Next Up

- `05-patient-hospital-discovery-and-booking.md` — Patient nearby connected-hospital search (`30 km` default via area/pincode or GPS + expand-beyond-30 km toggle), hospital detail page with doctors & bed pricing/availability, doctor & bed booking APIs/UI, and My Appointments tracking with appointment numbers (`APT-...`).

## Open Questions

- None currently blocking Phase 5.

## Architecture Decisions

- Dark-only theme tokens from `CONTEXT/ui-context.md` are defined in `:root` and `.dark` inside `app/globals.css`, mapped to Tailwind utilities via `@theme inline` (`bg-base`, `bg-surface`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.), and bound to `shadcn/ui` semantic CSS variables so `components/ui/*` remain unmodified.
- `lib/utils.ts` re-exports `cn` from the `cn` package installed by `shadcn@4.24.1` (`clsx` + `tailwind-merge` compatible class merging).
- **Custom Authentication from Scratch**: PostgreSQL `User`, `Session`, `OAuthAccount`, and `PasswordResetToken` models using async `scrypt` password hashing (`salt:hash` hex format) + `timingSafeEqual` + constant-time dummy verification on unknown emails, HMAC-SHA256 signed `HttpOnly` `hmc_session` cookies backed by SHA-256 hashed DB tokens, sliding-window rate limiting, same-origin CSRF checks, and from-scratch Google (PKCE S256) and Facebook OAuth2 flows.
- **4-Layer Strict RBAC + Hidden Internal Roles**: Enforced via `proxy.ts`, Server Layout `AuthenticatedPortalLayout` / `requireRole()` (with `await io()` + `<Suspense>`), API `requireApiRole()` + Zod validation, and Prisma service-layer `userId`/`hospitalId` scoping. Internal `REVIEWER` (`/me.reviewer` -> `/reviewer`) and `ADMIN` (`/me.admin` -> `/admin`) roles are excluded from public UI and signup, with passwords kept strictly in gitignored `.env`.
- **Manual Hospital License Verification & Ephemeral Photo Purge**: `/connect-hospital` saves hospitals as `PENDING_REVIEW` (`isConnected: false`, zero invite codes) with a magic-byte-verified JPEG/PNG/WebP license photo (`<= 5 MB`) in `HospitalLicenseDocument`. Approving or rejecting via `/api/reviewer/hospitals/[id]/decision` atomically deletes `HospitalLicenseDocument` in the same Prisma `$transaction` so PostgreSQL never accumulates images.
- **30 km Connected Hospital Search**: Hospital addresses and patient area queries are geocoded via free OpenStreetMap Nominatim (`lib/geo.ts`, with manual coordinate fallback) and filtered by bounding-box + Haversine distance (`<= 30 km`, with optional expand toggle).
- **Database & Prisma 7.10.1 Setup**: Uses Prisma `7.10.1` with `prisma.config.ts`, `provider = "prisma-client"` generated into `lib/generated/prisma` (gitignored and ESLint-ignored), and `PrismaPg` (`@prisma/adapter-pg` + `pg`) in `lib/db.ts`. Local development uses `npx prisma dev --name mediweb --detach` (`localhost:51214`), keeping migrations 100% standard PostgreSQL for drop-in Docker (`postgres:16-alpine`) or managed Postgres in production.
- **Storage**: Local PostgreSQL for development + Vercel Blob in production with a local filesystem upload fallback in development; PostgreSQL stores URLs and metadata only (except ephemeral `HospitalLicenseDocument` images deleted upon review).

## Session Notes

- `01-design-system.md` implemented and verified (`npx --no-install tsc --noEmit`, `npm run lint`, `npm run build`, and `cn()` check all passed).
- Note: Running `next build` inside a sandboxed environment can cache a Turbopack loopback `EPERM` error in `.next`; clear `.next` before retrying outside the sandbox if encountered.
- `02-database-schema.md`, `03-auth-and-strict-rbac.md`, and `04-portal-shells-and-navigation.md` all verified and completed.
- `04b-hospital-verification-and-reviewer.md` implemented and verified:
  - Static: `npx --no-install tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` (38/38 routes + `Proxy (Middleware)`) all passed.
  - Security & Purge Integration Suite (7/7 passed): hidden roles excluded from `/` and blocked from `/api/auth/register` (`400`), spoofed magic bytes & `>5 MB` uploads rejected (`400`), pending hospitals held at `isConnected: false` with `0` invite codes, non-reviewers blocked (`401`/`403`/`307`), `/me.reviewer` fetched binary PNG (`200`, `Cache-Control: no-store`), APPROVE generated 3 codes & purged DB photo (`count=0`, `404`), REJECT purged DB photo (`count=0`, `404`), and `/me.admin` isolated strictly to `/admin`.
- Sample pending hospital seeded (`Sunrise Heart & General Clinic`) with a sample PNG license photo ready for live inspection at `/reviewer`.
