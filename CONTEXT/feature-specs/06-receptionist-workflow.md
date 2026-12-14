Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're building the complete Receptionist portal workflow: hospital-scoped appointment triage (Accept, Reject, Cancel, Complete) with automatic bed availability sync reflected on the Patient side, hospital patient directory & past history viewer, and secure Medical Report / Scanned Prescription uploads.

## 1. Private File Storage (`lib/storage.ts` & `GET /api/files/[filename]`)
- Support **Vercel Blob** when `BLOB_READ_WRITE_TOKEN` is set, with an automatic **private local filesystem fallback** (`.uploads/`, gitignored) in development.
- Validate uploaded files by binary magic bytes (**PDF**, **JPEG**, **PNG**, **WebP**) and `<= 10 MB` max size.
- Serve private local files strictly via `GET /api/files/[filename]` after verifying the caller's PostgreSQL session and checking ownership/hospital association on `MedicalReport` or `Prescription` (owning `PATIENT`, hospital `RECEPTIONIST` / `DOCTOR` / `PHARMACY`, or `ADMIN` only).

## 2. Receptionist Services & APIs (Strictly `RECEPTIONIST` + `hospitalId` Scoped)
- `GET /api/receptionist/appointments` & `PATCH /api/receptionist/appointments/[id]/status`:
  - Transitions: `PENDING -> ACCEPTED | REJECTED | CANCELLED`; `ACCEPTED -> COMPLETED | CANCELLED`.
  - Records `handledById`, `handledAt`, optional notes, and `AuditLog`.
  - **Automatic Bed Sync:** Accepting a `BED` booking checks `bed.status === AVAILABLE` (rejects with `409` if already occupied) and marks the bed `OCCUPIED`; cancelling or completing an accepted `BED` booking frees the bed back to `AVAILABLE` (immediately reflected in the Patient portal).
- `GET /api/receptionist/patients` & `GET /api/receptionist/patients/[id]/history`:
  - Scoped strictly to patients associated with the receptionist's hospital.
- `POST /api/receptionist/records` (`multipart/form-data`):
  - Uploads a validated PDF/image and creates either a `MedicalReport` or a `Prescription` (`fileUrl` reference stored in PostgreSQL) + `AuditLog`.

## 3. Receptionist Portal UI
- `/receptionist` — Live KPI cards + interactive **Appointment Queue** (`components/receptionist/appointment-queue.tsx`) with status/type filters and Accept / Reject / Cancel / Complete actions.
- `/receptionist/patients` & `/receptionist/patients/[id]` — Searchable hospital patient directory and full clinical history view (profile, past appointments, medical reports, prescriptions).
- `/receptionist/prescriptions` — Upload Medical Report or Scanned Prescription form (`components/receptionist/record-upload-form.tsx`) + recent uploads table.

### Check when done
- Accepting a `BED` booking marks the bed `OCCUPIED` and prevents double-booking (`409`); cancelling/completing frees it back to `AVAILABLE`, immediately reflected in Patient views.
- Accepting/rejecting/cancelling appointments updates Patient `/patient/appointments` live.
- Uploading a PDF/image Medical Report and Scanned Prescription succeeds (`201`); unauthorized users & other patients receive `401`/`403` on `/api/files/[filename]`.
- Cross-hospital IDOR blocked (`404`) across appointments and patient history.
- `npx --no-install tsc --noEmit`, `npm run lint`, and `npm run build` pass cleanly.
