Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're securing the Hospital Connect onboarding flow with mandatory license photo verification, hidden `REVIEWER` and `ADMIN` handler accounts (`/me.reviewer` and `/me.admin`), manual approval/rejection, and atomic deletion of license photos from PostgreSQL upon review.

## 1. Schema & Migration (`prisma/schema.prisma`)
- Add `REVIEWER` and `ADMIN` to `enum Role`.
- Add `enum HospitalApprovalStatus` (`PENDING_REVIEW`, `APPROVED`, `REJECTED`).
- Add `username String? @unique` to `User` (used for internal handler logins `/me.reviewer` and `/me.admin`).
- Update `Hospital`:
  - `approvalStatus HospitalApprovalStatus @default(PENDING_REVIEW)`
  - `isConnected Boolean @default(false)` (only set `true` upon manual `APPROVE`)
  - `submittedByName String?`, `submittedByEmail String?`, `licenseNumber String?`
  - `reviewedById String?`, `reviewedAt DateTime?`, `reviewNotes String?`
  - Index `[approvalStatus]`.
- Add `HospitalLicenseDocument` (`id`, `hospitalId` unique, `fileName`, `mimeType`, `fileSize`, `imageData Bytes`, `uploadedAt`, `onDelete: Cascade`).
- Migration marks existing connected hospitals `APPROVED`.

## 2. Hidden Internal Auth & Strict RBAC
- Never display `REVIEWER` or `ADMIN` on `/` role cards, demo quick-fill buttons, or public registration.
- `registerSchema` strictly permits only `PATIENT`, `DOCTOR`, `RECEPTIONIST`, `PHARMACY`.
- Login supports standard emails plus internal usernames `/me.reviewer` and `/me.admin`, and dedicated unlisted sign-in pages exist at `/me.reviewer` and `/me.admin`.
- `proxy.ts`, `AuthenticatedPortalLayout`, and `requireApiRole()` strictly isolate `/reviewer/*` to `REVIEWER` and `/admin/*` to `ADMIN`.
- Handler passwords are stored only in `.env` (`REVIEWER_PASSWORD`, `ADMIN_PASSWORD`, never committed) and hashed with `scrypt` in `prisma/seed.ts`.

## 3. License Photo Validation, Upload & Atomic Auto-Delete
- `lib/validators/license-image.ts` — Validates JPEG/PNG/WebP magic bytes and `<= 5 MB` size limit.
- `POST /api/hospitals/connect` — Accepts `multipart/form-data` (`payload` + `licensePhoto`), rate-limited (`5 / 15 min` per IP), creates `Hospital` (`PENDING_REVIEW`, `isConnected: false`), initial `Bed` rows, and `HospitalLicenseDocument` (`imageData Bytes`). Issues zero invite codes until approved.
- `GET /api/reviewer/hospitals` — Lists hospitals by `approvalStatus` (`REVIEWER` or `ADMIN` only) without fetching `imageData` bytes.
- `GET /api/reviewer/hospitals/[id]/license` — Streams `imageData` with `Cache-Control: no-store, private` and `X-Content-Type-Options: nosniff` (`REVIEWER` or `ADMIN` only); returns `404` once deleted.
- `POST /api/reviewer/hospitals/[id]/decision` — Inside a single Prisma `$transaction`:
  - `APPROVE`: marks `APPROVED` + `isConnected = true`, generates 3 active `HospitalInviteCode`s (`DOCTOR`, `RECEPTIONIST`, `PHARMACY`), **deletes `HospitalLicenseDocument`**, and writes `AuditLog`.
  - `REJECT`: marks `REJECTED` + `isConnected = false`, **deletes `HospitalLicenseDocument`**, and writes `AuditLog`.

## 4. UI
- Update `/connect-hospital` form with applicant details, license number, license photo upload + preview, and a `"Submitted for Manual Review"` confirmation state.
- Build `/reviewer` & `/reviewer/approved` portals with license photo preview + zoom modal, Approve/Reject actions, and copyable generated invite codes.
- Build `/admin` & `/admin/reviews` portal showing platform-wide counts, audit log feed, and hospital verification queue.

### Check when done
- Non-image or `> 5 MB` license uploads rejected (`400`).
- Pending hospital stays `isConnected = false` with `0` invite codes.
- Non-reviewer roles blocked from `/reviewer`, `/admin`, and `/api/reviewer/**`.
- Approving AND rejecting both hard-delete `HospitalLicenseDocument` atomically (`GET .../license` returns `404`, DB count `0`).
- `tsc --noEmit`, `npm run lint`, and `npm run build` pass.
