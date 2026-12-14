# Feature Spec 07 — Doctor Clinical Workflow

## Goal
Deliver the complete, strictly doctor-scoped clinical workspace on `/doctor`, `/doctor/patients`, `/doctor/patients/[id]`, and `/doctor/prescriptions` with live auto-sync, full assigned-patient clinical history inspection, consultation completion synced to Patient & Receptionist, and a structured medicine prescription builder (plus optional scanned prescription attachment) routed automatically to the hospital's Pharmacy queue.

## Scope & RBAC Boundaries
- **Allowed Role:** `DOCTOR` only (4-layer enforcement: `proxy.ts`, `requireRole("DOCTOR")`, `requireApiRole(["DOCTOR"])`, and Prisma service-layer scoping by `session.doctorProfileId` + `session.hospitalId`).
- **Strict Practice Isolation (IDOR Prevention):**
  - Doctors can ONLY view and complete appointments assigned to their own `doctorProfileId` at their own `hospitalId`.
  - Doctors can ONLY inspect clinical histories and create prescriptions for patients assigned to their practice at their `hospitalId` (cross-doctor and cross-hospital attempts return `404`).
  - Patient-to-doctor ownership is verified **before** writing any optional uploaded prescription scan to storage (zero orphan files).
  - Private medical reports and scanned prescriptions are served strictly through `/api/files/[filename]` with RBAC checks.

## API Routes
1. `GET /api/doctor/appointments` — Lists the doctor's assigned appointments (sorted `ACCEPTED` first) + live KPI summary (`acceptedCount`, `completedCount`, `assignedPatientsCount`, `issuedPrescriptionsCount`).
2. `PATCH /api/doctor/appointments/[id]/complete` — Marks an assigned `ACCEPTED` consultation `COMPLETED` with optional clinical notes + writes `AuditLog`. Syncs live to Patient & Receptionist portals.
3. `GET /api/doctor/patients` — Lists distinct patients assigned to this doctor at their hospital with visit/report/prescription counts and blood group/allergies.
4. `GET /api/doctor/patients/[id]/history` — Returns the assigned patient's full longitudinal clinical timeline at this hospital (profile, appointments, medical reports, prescriptions + medicine items).
5. `GET /api/doctor/prescriptions` — Lists prescriptions issued by this doctor at their hospital with live per-item Pharmacy dispense statuses.
6. `POST /api/doctor/prescriptions` — Creates a structured `Prescription` (`status: PENDING_DISPENSE`) + `PrescriptionItem[]` + optional magic-byte-verified PDF/image attachment + `AuditLog` in an atomic transaction.

## Verification Criteria
- `tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` pass cleanly.
- Live integration & IDOR suite verifies:
  1. Consultation queue & 5s live sync API return doctor-scoped data only.
  2. Doctor completes an `ACCEPTED` appointment -> live reflection (`COMPLETED`) on Patient & Receptionist APIs.
  3. Structured prescription with multiple medicines + PDF attachment persists atomically as `PENDING_DISPENSE` and is downloadable (`200`) by owning doctor/patient and blocked (`403`) for foreign hospital doctor.
  4. Cross-doctor/cross-hospital IDOR (`doctor2@mediweb.local` at Medistar vs Apollo patient/appointment/prescription) returns `404`/`403` with zero orphan files created.
