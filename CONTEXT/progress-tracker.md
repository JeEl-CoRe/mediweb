# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 3 — Authentication, Strict 4-Layer RBAC & Unified Landing/Auth UI (Completed) -> Ready for Phase 4 (`04-portal-shells-and-navigation.md`)

## Current Goal

- From-scratch auth, 4-layer strict RBAC, and unified landing + login/register experience verified; ready for Phase 4 portal navigation shells and Hospital Connect onboarding.

## Completed

- `01-design-system.md` — Configured `shadcn/ui` (`base-nova` style), installed `Button`, `Card`, `Dialog`, `Input`, `Tabs`, `Textarea`, `ScrollArea`, and `lucide-react`, verified `lib/utils.ts` (`cn()`), and applied dark-only CSS custom property tokens in `app/globals.css` and `app/layout.tsx`.
- **Phase 0 — Context Alignment & Master Plan** — Synced `CONTEXT/Project-overview.md`, `CONTEXT/achitecture-context.md`, and `CONTEXT/code-standars.md` with the approved HMS architecture, added `CONTEXT/implementation-plan.md`, and wrote `CONTEXT/feature-specs/02-database-schema.md`.
- `02-database-schema.md` — Pinned Prisma `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `dotenv`, dev `tsx` + `@types/pg`), created `prisma.config.ts`, `.env.example`, full 8-enum / 15-model `prisma/schema.prisma`, hot-reload-safe `lib/db.ts` singleton, and idempotent `prisma/seed.ts`. Started local PostgreSQL via `npx prisma dev --name mediweb --detach`, applied `20261213094025_init`, and verified seed idempotency across two consecutive runs.
- `03-auth-and-strict-rbac.md` — Installed `zod`, implemented custom from-scratch auth (`lib/auth/*`, `lib/validators/auth.ts`, `proxy.ts`), all 8 auth & OAuth2 API routes (`app/api/auth/**`), unified dark-theme landing + Sign In / Create Account page (`app/page.tsx`), `/forgot-password`, `/reset-password`, `/unauthorized`, and 4 strictly role-locked portal entry layouts & pages (`/patient`, `/doctor`, `/receptionist`, `/pharmacy`).

## In Progress

- None.

## Next Up

- `04-portal-shells-and-navigation.md` — Full dark-theme portal navigation shells for all 4 roles + Hospital Connect onboarding flow (`/connect-hospital`) with OpenStreetMap Nominatim geocoding and staff invite code generation.

## Open Questions

- None currently blocking Phase 4.

## Architecture Decisions

- Dark-only theme tokens from `CONTEXT/ui-context.md` are defined in `:root` and `.dark` inside `app/globals.css`, mapped to Tailwind utilities via `@theme inline` (`bg-base`, `bg-surface`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.), and bound to `shadcn/ui` semantic CSS variables so `components/ui/*` remain unmodified.
- `lib/utils.ts` re-exports `cn` from the `cn` package installed by `shadcn@4.24.1` (`clsx` + `tailwind-merge` compatible class merging).
- **Custom Authentication from Scratch**: PostgreSQL `User`, `Session`, `OAuthAccount`, and `PasswordResetToken` models using async `scrypt` password hashing (`salt:hash` hex format) + `timingSafeEqual` + constant-time dummy verification on unknown emails, HMAC-SHA256 signed `HttpOnly` `hmc_session` cookies backed by SHA-256 hashed DB tokens, sliding-window rate limiting, same-origin CSRF checks, and from-scratch Google (PKCE S256) and Facebook OAuth2 flows.
- **4-Layer Strict RBAC**: Enforced via `proxy.ts` edge route-prefix isolation (HMAC cookie verification), Server Layout `RoleLayoutGuard` / `requireRole()` DB checks (wrapped in `<Suspense>` for Next.js 16 `cacheComponents`), API `requireApiRole()` + Zod validation, and Prisma service-layer `userId`/`hospitalId` scoping.
- **Hospital Connect & Staff Onboarding**: Public signup creates `PATIENT` accounts only; `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` accounts require an active role-matching `HospitalInviteCode` atomically verified and incremented inside a Prisma `$transaction`.
- **30 km Connected Hospital Search**: Hospital addresses and patient area queries are geocoded via free OpenStreetMap Nominatim (with manual coordinate fallback) and filtered by bounding-box + Haversine distance (`<= 30 km`, with optional expand toggle).
- **Database & Prisma 7.10.1 Setup**: Uses Prisma `7.10.1` with `prisma.config.ts`, `provider = "prisma-client"` generated into `lib/generated/prisma` (gitignored and ESLint-ignored), and `PrismaPg` (`@prisma/adapter-pg` + `pg`) in `lib/db.ts`. Local development uses `npx prisma dev --name mediweb --detach` (`localhost:51214`), keeping migrations 100% standard PostgreSQL for drop-in Docker (`postgres:16-alpine`) or managed Postgres in production.
- **Storage**: Local PostgreSQL for development + Vercel Blob in production with a local filesystem upload fallback in development; PostgreSQL stores URLs and metadata only.

## Session Notes

- `01-design-system.md` implemented and verified (`npx --no-install tsc --noEmit`, `npm run lint`, `npm run build`, and `cn()` check all passed).
- Note: Running `next build` inside a sandboxed environment can cache a Turbopack loopback `EPERM` error in `.next`; clear `.next` before retrying outside the sandbox if encountered.
- `02-database-schema.md` implemented and verified: `prisma validate`, `prisma generate`, `prisma migrate dev --name init` (`20261213094025_init`), `prisma db seed` (ran twice idempotently), `tsc --noEmit`, `npm run lint`, and `npm run build` all passed.
- `03-auth-and-strict-rbac.md` implemented and verified:
  - Static: `npx --no-install tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` (19/19 routes + `Proxy (Middleware)`) all passed.
  - Backend integration tests: all 6 groups passed (unauthenticated redirects & 401s, invalid password & cross-origin CSRF rejection, 4-role login + cross-role isolation matrix, tampered cookie rejection, DB session revocation on logout, privilege escalation rejection + valid invite-code doctor registration, forgot/reset password with global session revocation + single-use token check, OAuth graceful unconfigured redirects).
  - Frontend SSR HTML checks: verified landing `/`, `/forgot-password`, `/reset-password`, `/unauthorized`, `/login`, `/register`, and all 4 authenticated portals render cleanly. Automated Chrome DevTools browser clicks could not connect because Chrome remote debugging (`DevToolsActivePort`) was not active on the host; local dev server is running at `http://localhost:3000` for visual check.
- Seeded demo accounts (password: `Password@123`): `patient@mediweb.local`, `doctor@mediweb.local` (Apollo Care), `doctor2@mediweb.local` (Medistar), `receptionist@mediweb.local` (Apollo Care), `pharmacy@mediweb.local` (Apollo Care).
