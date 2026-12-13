# Progress Tracker

Update this file whenever the current phase, active feature, or implementation state changes.

## Current Phase

- Phase 2 — Database Schema & Seed (Completed) -> Ready for Phase 3 (`03-auth-and-strict-rbac.md`)

## Current Goal

- PostgreSQL schema, Prisma 7 client singleton, initial migration, and idempotent seed complete; ready to write and execute `03-auth-and-strict-rbac.md`.

## Completed

- `01-design-system.md` — Configured `shadcn/ui` (`base-nova` style), installed `Button`, `Card`, `Dialog`, `Input`, `Tabs`, `Textarea`, `ScrollArea`, and `lucide-react`, verified `lib/utils.ts` (`cn()`), and applied dark-only CSS custom property tokens in `app/globals.css` and `app/layout.tsx`.
- **Phase 0 — Context Alignment & Master Plan** — Synced `CONTEXT/Project-overview.md`, `CONTEXT/achitecture-context.md`, and `CONTEXT/code-standars.md` with the approved HMS architecture, added `CONTEXT/implementation-plan.md`, and wrote `CONTEXT/feature-specs/02-database-schema.md`.
- `02-database-schema.md` — Pinned Prisma `7.10.1` (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `dotenv`, dev `tsx` + `@types/pg`), created `prisma.config.ts`, `.env.example`, full 8-enum / 15-model `prisma/schema.prisma`, hot-reload-safe `lib/db.ts` singleton, and idempotent `prisma/seed.ts`. Started local PostgreSQL via `npx prisma dev --name mediweb --detach`, applied `20261213094025_init`, and verified seed idempotency across two consecutive runs.

## In Progress

- None.

## Next Up

- `03-auth-and-strict-rbac.md` — Custom from-scratch authentication (register, login, logout, forgot/reset password, Google/GitHub/Facebook OAuth2), DB-backed sessions, `proxy.ts` edge isolation, `lib/auth/guards.ts`, and `/unauthorized`.

## Open Questions

- None currently blocking Phase 3.

## Architecture Decisions

- Dark-only theme tokens from `CONTEXT/ui-context.md` are defined in `:root` and `.dark` inside `app/globals.css`, mapped to Tailwind utilities via `@theme inline` (`bg-base`, `bg-surface`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.), and bound to `shadcn/ui` semantic CSS variables so `components/ui/*` remain unmodified.
- `lib/utils.ts` re-exports `cn` from the `cn` package installed by `shadcn@4.24.1` (`clsx` + `tailwind-merge` compatible class merging).
- **Custom Authentication from Scratch**: PostgreSQL `User`, `Session`, `OAuthAccount`, and `PasswordResetToken` models using `scrypt` password hashing (`salt:hash` hex format), HTTP-only DB-backed session cookies, and Google/GitHub/Facebook OAuth2 (replacing Clerk in `achitecture-context.md`).
- **4-Layer Strict RBAC**: Enforced via `proxy.ts` edge route-prefix isolation, Server Layout `requireRole()` checks, API `requireApiRole()` + Zod validation, and Prisma service-layer `userId`/`hospitalId` scoping.
- **Hospital Connect & Staff Onboarding**: Self-service Hospital Connect flow captures full hospital address and generates role-scoped `HospitalInviteCode` entries for `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` accounts; `PATIENT` accounts register publicly.
- **30 km Connected Hospital Search**: Hospital addresses and patient area queries are geocoded via free OpenStreetMap Nominatim (with manual coordinate fallback) and filtered by bounding-box + Haversine distance (`<= 30 km`, with optional expand toggle).
- **Database & Prisma 7.10.1 Setup**: Uses Prisma `7.10.1` with `prisma.config.ts`, `provider = "prisma-client"` generated into `lib/generated/prisma` (gitignored and ESLint-ignored), and `PrismaPg` (`@prisma/adapter-pg` + `pg`) in `lib/db.ts`. Local development uses `npx prisma dev --name mediweb --detach` (`postgres://postgres:postgres@localhost:51214/template1?sslmode=disable`), keeping migrations 100% standard PostgreSQL for drop-in Docker (`postgres:16-alpine`) or managed Postgres in production.
- **Storage**: Local PostgreSQL for development + Vercel Blob in production with a local filesystem upload fallback in development; PostgreSQL stores URLs and metadata only.

## Session Notes

- `01-design-system.md` implemented and verified (`npx --no-install tsc --noEmit`, `npm run lint`, `npm run build`, and `cn()` check all passed).
- Note: Running `next build` inside a sandboxed environment can cache a Turbopack loopback `EPERM` error in `.next`; clear `.next` before retrying outside the sandbox if encountered.
- `02-database-schema.md` implemented and verified: `prisma validate`, `prisma generate`, `prisma migrate dev --name init` (`20261213094025_init`), `prisma db seed` (ran twice idempotently), `tsc --noEmit`, `npm run lint`, and `npm run build` all passed.
- Seeded demo accounts (password: `Password@123`): `patient@mediweb.local`, `doctor@mediweb.local` (Apollo Care), `doctor2@mediweb.local` (Medistar), `receptionist@mediweb.local` (Apollo Care), `pharmacy@mediweb.local` (Apollo Care).
- Seeded connected hospitals (4): Apollo Care (Navrangpura, Ahmedabad), Medistar (Satellite, Ahmedabad), Lifeline (Sector 11, Gandhinagar, ~22 km — inside 30 km), and Horizon Regional (Nadiad, ~49 km — outside 30 km for boundary testing).
