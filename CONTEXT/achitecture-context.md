# Architecture Context

## Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Framework | Next.js 16.5 + TypeScript | App Router, React 19, RSC default, `proxy.ts` request boundary |
| UI | Tailwind CSS v4 + shadcn/ui | Dark-only CSS custom property tokens in `app/globals.css` and component composition |
| Auth | Custom from-scratch Auth | PostgreSQL `User`, `Session`, `OAuthAccount`, `PasswordResetToken`, `scrypt` hashing, HTTP-only cookies, Google/Facebook OAuth2 |
| Database | Prisma + PostgreSQL | HMS relational records: users, sessions, hospitals, invite codes, beds, appointments, prescriptions, medicine items, medical reports, audit logs |
| File Storage | Vercel Blob (local dev fallback) | Uploaded prescription scans and medical report files; PostgreSQL stores URLs and metadata only |
| Geocoding & Distance | OpenStreetMap Nominatim | Free address/area geocoding (with manual coordinate fallback) + Haversine 30 km radius filtering |

## System Boundaries

- `proxy.ts` — Edge request guard enforcing authentication and strict role route-prefix isolation (`/patient/*`, `/doctor/*`, `/receptionist/*`, `/pharmacy/*`, plus unlisted internal `/reviewer/*` and `/admin/*`).
- `app/(auth)` — Login, Register, Forgot Password, Reset Password, and unlisted internal handler routes (`/me.reviewer`, `/me.admin`).
- `app/(portals)/{patient,doctor,receptionist,pharmacy,reviewer,admin}` — Role-isolated portal layouts & pages; each server layout verifies the database session via `requireRole()`.
- `app/api` — Thin, single-responsibility route handlers enforcing `requireApiRole()`, Zod input validation, and calling `lib/services/*`.
- `lib` — Shared infrastructure (`db.ts`, `auth/*`, `services/*`, `validators/*`, `geo.ts`, `storage.ts`, `utils.ts`).
- `components` — Pure UI composition (`components/ui/*` protected foundation + role-specific feature components).
- `prisma` — Relational schema, migrations, generated client, and seed data.

## Storage Model

- **PostgreSQL (via Prisma)**: Holds all HMS relational records, role assignments, ownership links, hospital associations, appointments, prescriptions, medicine items, medical report metadata, and audit logs. Ephemeral hospital verification license photos (`HospitalLicenseDocument.imageData`, `<= 5 MB`) are stored temporarily in PostgreSQL ONLY while `approvalStatus = PENDING_REVIEW` and hard-deleted atomically on Approve or Reject.
- **Vercel Blob (with local filesystem upload fallback in development)**: Stores uploaded prescription scans and medical report binaries; PostgreSQL stores only the resulting file URL and metadata.

## Auth & Strict RBAC Model (4 Layers)

Every role only accesses its own portal and data, enforced across 4 layers:

1. **`proxy.ts` Edge Route Isolation**: Reads the session cookie on every request; redirects unauthenticated users on protected routes to `/login`, and redirects authenticated users attempting to access another role's URL prefix back to their own portal root.
2. **Server Layout `requireRole("<ROLE>")` Verification**: Every portal layout (`app/(portals)/<role>/layout.tsx`) validates the active database `Session` and `User.role` on every render, redirecting unauthorized access to `/unauthorized`.
3. **API `requireApiRole([...])` + Zod Validation**: Every `app/api/**` handler verifies session and role (`401` if unauthenticated, `403` if wrong role) and parses request payloads with Zod before executing any logic.
4. **Prisma Service-Layer Scoping**: All queries and mutations in `lib/services/*` derive `userId` and `hospitalId` strictly from the verified server session—never from request bodies—preventing IDOR across patients or across hospitals.
