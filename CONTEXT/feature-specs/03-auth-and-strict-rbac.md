Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're building the complete from-scratch authentication system, 4-layer strict RBAC enforcement, and the unified dark-themed landing + login/register experience.

## 1. Dependencies & Environment
- Install `zod` for strict input validation at all API boundaries.
- Add `SESSION_SECRET` to `.env.example` and `.env` (used for HMAC-SHA256 signing of the `hmc_session` cookie).

## 2. Core Auth Infrastructure (`lib/auth/`)
- `lib/auth/constants.ts` — Cookie names (`hmc_session`, `hmc_oauth_state`), session TTL (7 days), reset token TTL (30 minutes), and canonical `ROLE_HOME_PATH` mapping (`/patient`, `/doctor`, `/receptionist`, `/pharmacy`).
- `lib/auth/password.ts` — Async `scrypt` password hashing (`salt:hash` hex format matching `prisma/seed.ts`) and timing-safe verification via `crypto.timingSafeEqual` (including dummy hash verification to prevent email enumeration timing leaks).
- `lib/auth/cookie.ts` — Edge-compatible Web Crypto (`crypto.subtle`) HMAC-SHA256 cookie token signer/verifier (`<rawToken>.<role>.<expMs>.<sig>`) and SHA-256 token hashing for PostgreSQL lookups.
- `lib/auth/session.ts` — Server-side DB session lifecycle (`createSession`, `getVerifiedSession`, `revokeSession`, `revokeAllUserSessions`) backed by PostgreSQL `Session` + `User` + role profile tables.
- `lib/auth/guards.ts` — Layer 2 (`requireRole(role)` for Server Layouts/Pages -> redirects to `/` or `/unauthorized`) and Layer 3 (`requireApiRole(allowedRoles)` for Route Handlers -> returns `401`/`403` with typed `AuthenticatedContext` including `userId`, `role`, `hospitalId`, `doctorProfileId`, `staffDepartment`, `patientProfileId`).
- `lib/auth/rate-limit.ts` & `lib/auth/csrf.ts` — Sliding-window rate limiting for auth endpoints and same-origin `Origin`/`Referer` verification on state-changing requests.
- `lib/auth/oauth.ts` — From-scratch OAuth 2.0 Authorization Code (+ PKCE S256 for Google) providers for **Google** and **Facebook** with signed `HttpOnly` state cookie.
- `lib/validators/auth.ts` — Strict Zod schemas for register (patient vs invite-code staff), login, forgot-password, and reset-password.

## 3. Layer 1 Edge Request Guard (`proxy.ts`)
- Implements Next.js 16 `proxy(request)` convention.
- Verifies `hmc_session` HMAC signature and expiration on protected prefixes (`/patient/*`, `/doctor/*`, `/receptionist/*`, `/pharmacy/*`) and auth entry pages (`/`, `/login`, `/register`).
- Unauthenticated visitors on protected portals redirect to `/?next=<pathname>`.
- Authenticated visitors hitting another role's prefix redirect immediately to their own role dashboard.
- Authenticated visitors hitting `/`, `/login`, or `/register` redirect directly to their own role dashboard.

## 4. Auth API Routes (`app/api/auth/`)
- `POST /api/auth/register` — Public `PATIENT` signup or hospital-invite-code-verified `DOCTOR`/`RECEPTIONIST`/`PHARMACY` signup inside a Prisma transaction + `AuditLog` + DB session.
- `POST /api/auth/login` — Email/password login with timing-safe verification, rate limiting, `AuditLog`, and DB session cookie.
- `POST /api/auth/logout` — Revokes DB `Session`, clears cookie, writes `AuditLog`.
- `GET /api/auth/me` — Returns verified DB session user + role + hospital info (or `401`).
- `POST /api/auth/forgot-password` — Generates hashed 30-minute `PasswordResetToken` (generic response to prevent email enumeration; logs reset URL in dev and exposes `devResetUrl` only when `NODE_ENV === "development"`).
- `POST /api/auth/reset-password` — Validates token, updates password, marks token used, and revokes all existing sessions for the user.
- `GET /api/auth/oauth/[provider]` & `GET /api/auth/oauth/[provider]/callback` — Google and Facebook OAuth2 flows (gracefully notifies UI if provider credentials are unset in `.env`; new social users default to `PATIENT` so staff invite RBAC is never bypassed).

## 5. Unified Landing + Auth UI & Role-Locked Portal Entries
- `/` (`app/page.tsx`) — Unified dark-only landing + Sign In / Create Account experience using CSS tokens from `CONTEXT/ui-context.md` and untouched `components/ui/*` primitives:
  - Left column: MediWeb / HMC brand hero, 30 km connected hospital & 4-portal overview, role preview cards, and security highlights.
  - Right column: Interactive `Tabs` (`Sign In` | `Create Account`), social login buttons (Google, Facebook), patient vs invite-code staff registration switcher, password visibility toggle, and dev-mode demo account quick-fill pills.
- `/login` & `/register` — Redirect cleanly to `/?mode=login` and `/?mode=register`.
- `/forgot-password` & `/reset-password` — Dedicated dark-themed recovery screens.
- `/unauthorized` — Clean `403` access-denied screen linking back to the user's own portal.
- Protected role portal layouts & verified starter dashboards (`app/(portals)/{patient,doctor,receptionist,pharmacy}/layout.tsx` & `page.tsx`) enforcing Layer 2 `requireRole()` + logout button.

### Check when done
- Backend integration tests verify register (patient + valid/invalid staff invite code), login, `/api/auth/me`, forgot/reset password with session revocation, logout, forged cookie rejection, and cross-role isolation across all 4 roles.
- Frontend browser verification tests landing/auth UI rendering, sign-in flow, cross-role redirect enforcement, and sign-out flow with zero console errors.
- `npx --no-install tsc --noEmit`, `npm run lint`, and `npm run build` all pass.
- `CONTEXT/progress-tracker.md` and `CONTEXT/implementation-plan.md` updated.
