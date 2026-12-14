## General

- Keep modules small and single-purpose.
- Fix root causes - do not layer workarounds.
- Do not mix unrelated concerns in one component or route.
- Respect the system boundaries defined in `CONTEXT/achitecture-context.md`.

## Typescript

1. Strict mode is required throughout the project.
2. Avoid `any`; use explicit interfaces or narrowly scoped types.
3. Validate unknown external input at system boundaries before trusting it.
4. Use `interface` for object contracts.

## Next.js

1. Default to React Server Components.
2. Add `"use client"` only when the component needs browser interactivity, hooks, or real-time state.
3. Keep route handlers focused on a single responsibility.
4. Long-running work belongs in background tasks, not in request handlers.

## Styling

1. Use CSS custom property tokens defined in `globals.css` - no raw Tailwind color classes like `zinc-*` or hardcoded hex values.
2. Reference tokens through their Tailwind utility names: `bg-base`, `text-copy-primary`, `border-surface-border`, `text-brand`, etc.
3. Maintain the border radius scale: `rounded-xl` for small elements, `rounded-2xl` for cards, `rounded-3xl` for modals.

## API Routes

1. Validate and parse request input before any logic runs.
2. Enforce `requireApiRole()` and session-derived ownership / hospital checks before any query or mutation.
3. Return consistent, predictable response shapes.
4. Keep route handlers thin - push business logic into `lib/services/*`.

## Data and Storage

1. All HMS relational records belong in PostgreSQL via Prisma.
2. Uploaded medical report and prescription files belong in Vercel Blob (or local filesystem upload fallback in development); PostgreSQL stores only the file URL reference and metadata.
3. Do not store permanent large binary or generated file payloads directly in the database (only ephemeral `HospitalLicenseDocument.imageData` <= 5 MB while `PENDING_REVIEW`, atomically deleted on review decision).
4. All reads and mutations must enforce session-derived `userId` and `hospitalId` ownership checks; sensitive cross-role mutations write an `AuditLog` record.

## File Organization

1. `proxy.ts` - Edge request authentication and strict role route-prefix guard.
2. `app/api/` - Thin route handlers for auth, hospitals, appointments, patients, prescriptions, and reports.
3. `lib/auth/` - Password hashing, session management, OAuth2 helpers, and role guards.
4. `lib/services/` - Role-scoped Prisma business logic.
5. `lib/validators/` - Zod schemas per domain.
6. `lib/geo.ts` & `lib/storage.ts` - Nominatim geocoding / Haversine distance and Blob/local file storage helpers.
7. `components/` - UI composition only; no business logic, and never modify `components/ui/*`.
8. `prisma/` - Relational schema, migrations, and seed data.
9. Name files after the responsibility they contain, not the technology.
