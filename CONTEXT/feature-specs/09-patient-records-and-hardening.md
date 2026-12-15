# Feature Spec 09 — Patient Medical Records, Prescriptions & Final Security Hardening

## Goal
Complete the final two Patient portal views — `/patient/records` (Medical Reports) and `/patient/prescriptions` (Prescriptions & Live Pharmacy Medicine Status) — with zero placeholder pages remaining anywhere in MediWeb HMC, apply final upload/file security hardenings, and run a full 6-role RBAC, IDOR, CSRF, and secret audit across the entire platform.

## Scope & RBAC Boundaries
- **Allowed Role:** `PATIENT` only (`proxy.ts`, `requireRole("PATIENT")`, `requireApiRole(["PATIENT"])`, and Prisma service queries strictly scoped to `patientId === session.id`).
- **Cross-Patient Isolation:** A patient can NEVER read another patient's medical reports, prescriptions, or `/api/files/[filename]` attachments (`403` on file access; `0` foreign records returned on list APIs).

## API Routes
1. `GET /api/patient/records` — Lists all `MedicalReport` entries belonging strictly to `session.id`, ordered newest-first, including connected hospital metadata, uploader name, summary, and RBAC `fileUrl`.
2. `GET /api/patient/prescriptions` — Lists all `Prescription` entries belonging strictly to `session.id`, ordered newest-first, including structured `items[]` with live `isOutOfStock`, `isDispensed`, `dispensedAt`, `dispensedByName`, prescribing doctor/staff name, hospital metadata, and optional RBAC scan `fileUrl`.

## Final Security Hardening
1. **Orphan-Free Receptionist Uploads (`app/api/receptionist/records/route.ts`):** Verify `patientId` (and optional `appointmentId`) belong to the receptionist's hospital **before** calling `validateAndStoreMedicalFile()` so rejected uploads never write orphaned files to disk or Vercel Blob.
2. **File Download Sandboxing & Pre-DB Validation (`app/api/files/[filename]/route.ts`, `lib/storage.ts`):** Validate `SAFE_STORED_NAME_REGEX` before querying Prisma (`400` on malformed names) and attach `"Content-Security-Policy": "default-src 'none'; sandbox"` alongside `"X-Content-Type-Options": "nosniff"` and `"Cache-Control": "private, no-store, max-age=0"`.

## Verification Criteria
- Zero `SectionPlaceholder` usages remain in `app/`.
- `tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` pass cleanly.
- Full 6-role live verification confirms:
  1. Patient Medical Reports & Prescriptions render `200` with Live Auto-Sync and reflect live Receptionist uploads, Doctor prescriptions, Pharmacy Out-of-Stock ticks, and Order Dispensing.
  2. Cross-patient IDOR is strictly blocked (`0` foreign rows, `403` on foreign files).
  3. Malformed filenames return `400`, file responses carry `Content-Security-Policy: default-src 'none'; sandbox`, and rejected receptionist uploads leave `0` orphaned files on disk.
