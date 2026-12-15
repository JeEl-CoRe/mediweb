# HMC (MediWeb) — Master Design & Implementation Plan

## 1. System Architecture & Connected 4-Role Workflow

HMC is a unified Next.js 16 (App Router) hospital management system backed by **PostgreSQL + Prisma** for relational records and **Vercel Blob** (with a local filesystem upload fallback in development) for uploaded prescription scans and medical reports.

```mermaid
flowchart LR
    HC["Hospital Connect (/connect-hospital)"] -->|"Registers full address -> geocoded (lat, lng) + invite codes"| DB[("PostgreSQL + Prisma")]
    P["Patient Portal (/patient)"] -->|"Area / GPS search (30 km) & Book Doctor/Bed"| R["Receptionist Portal (/receptionist)"]
    R -->|"Accept / Reject / Cancel / Update Status"| P
    R -->|"Accepted Appointments"| D["Doctor Portal (/doctor)"]
    D -->|"Structured Medicine List & Prescription"| PH["Pharmacy Portal (/pharmacy)"]
    D -->|"Prescriptions & Clinical Notes"| P
    R -->|"Upload Prescription / Medical Reports"| P
    PH -->|"Dispense Medicine (Updates Status)"| P
    PH -->|"Dispense Status Sync"| D
```

### Core Scope Boundaries
- **In Scope:** Complete UI, backend, PostgreSQL schema, from-scratch auth (email/password, forgot/reset, Google/Facebook OAuth2), strict 4-role RBAC, Hospital Connect onboarding, 30 km nearby connected-hospital search, doctor & bed booking, receptionist triage & upload, doctor patient history & prescriptions, and pharmacy medicine dispensing.
- **Out of Scope (schema kept extensible):** Payment gateway & subscriptions, live ambulance/patient GPS tracking, AI medical assistant.

---

## 2. Strict Role-Based Access Control (4-Layer Defense in Depth)

Every user is strictly isolated to the portal, API routes, and data records permitted for their `Role` (`PATIENT`, `DOCTOR`, `RECEPTIONIST`, `PHARMACY`):

1. **Layer 1 — `proxy.ts` Edge Request Boundary:** Reads the session cookie on every request. Unauthenticated requests to protected routes redirect to `/login`. Authenticated users visiting another role's route prefix (`/patient/*`, `/doctor/*`, `/receptionist/*`, `/pharmacy/*`) redirect immediately to their own portal root.
2. **Layer 2 — Server Layout Guard (`app/(portals)/<role>/layout.tsx`):** Calls `requireRole("<ROLE>")` against PostgreSQL `Session` and `User` tables on every render. Redirects unauthorized roles to `/unauthorized`.
3. **Layer 3 — API Route Guard (`lib/auth/guards.ts`):** Every `app/api/**` handler calls `requireApiRole([...])` (`401` unauthenticated / `403` wrong role) and parses input with Zod before executing any logic.
4. **Layer 4 — Prisma Service-Layer Ownership & Hospital Scoping (`lib/services/*`):** All queries and mutations derive `userId` and `hospitalId` strictly from the verified server session—never from request bodies—preventing cross-patient or cross-hospital IDOR.

### Route & Permission Matrix

| Capability / Route | `PATIENT` (`/patient/*`) | `DOCTOR` (`/doctor/*`) | `RECEPTIONIST` (`/receptionist/*`) | `PHARMACY` (`/pharmacy/*`) |
| --- | :---: | :---: | :---: | :---: |
| Search connected hospitals (30 km) & view bed prices | Read | — | — | — |
| Book doctor or bed appointment | Create (self) | — | — | — |
| View appointments | Own only | Assigned to self | Hospital-wide | — |
| Accept / Reject / Cancel / Update appointment status | Cancel own pending | Mark completed | Full triage (hospital) | — |
| View patient past history & medical reports | Own only | Assigned patients | Hospital patients | Dispense-linked only |
| Create structured medicine list / Upload prescription | View own | Create + Upload | Upload | View hospital queue |
| Dispense medicines & update dispense status | View status | View status | — | Dispense (hospital) |

---

## 3. Connected Hospital Address + 30 km Area Search

1. **Hospital Onboarding (`/connect-hospital`):** When a hospital connects to HMC, it enters its structured address (`addressLine`, `area`, `city`, `state`, `postalCode`), contact details, specialties, and initial bed inventory. The server geocodes the address via **OpenStreetMap Nominatim** (with manual `latitude`/`longitude` fallback), stores `(latitude, longitude)`, sets `isConnected = true`, and issues role-scoped `HospitalInviteCode` entries for `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` staff.
2. **Patient Area Search (`GET /api/hospitals/nearby`):** The patient enters an area/city/pincode or clicks **Use My Location** (browser geolocation). The server resolves `(userLat, userLng)`, performs a bounding-box pre-filter on `[isConnected, latitude, longitude]`, and filters with the exact **Haversine formula** for `distanceKm <= 30`.
3. **Results & Fallback:** Connected hospitals within `30 km` appear nearest-first with exact distance (`km`), doctors, and bed types/prices. If none exist within `30 km` (or the patient opts in), an optional **Search beyond 30 km** toggle expands the radius.

---

## 4. Database Entity Overview

- **Identity & Auth:** `User`, `Session`, `OAuthAccount`, `PasswordResetToken`
- **Hospitals & Profiles:** `Hospital`, `HospitalInviteCode`, `Bed`, `PatientProfile`, `DoctorProfile`, `StaffProfile`
- **Clinical Workflow:** `Appointment`, `Prescription`, `PrescriptionItem`, `MedicalReport`, `AuditLog`

---

## 5. Phased Spec-Driven Roadmap

Following `CONTEXT/ai-workflow-rules.md`, each phase maps to a single verifiable spec in `CONTEXT/feature-specs/`:

| Phase | Spec File | Focus | Status |
| --- | --- | --- | --- |
| Phase 0 | — | Context Alignment & Master Plan | Completed |
| Phase 1 | `01-design-system.md` | Tailwind v4 dark-only tokens & `shadcn/ui` primitives | Completed |
| Phase 2 | `02-database-schema.md` | Prisma + PostgreSQL schema, `lib/db.ts`, & seed data | Completed |
| Phase 3 | `03-auth-and-strict-rbac.md` | Custom auth (login/register/forgot/reset/OAuth2), `proxy.ts`, & 4-layer guards | Completed |
| Phase 4 | `04-portal-shells-and-navigation.md` | Role-locked layouts & shells for all 4 portals + `/connect-hospital` | Completed |
| Phase 4.5 | `04b-hospital-verification-and-reviewer.md` | Manual license photo review, hidden `/me.reviewer` & `/me.admin`, atomic photo purge | Completed |
| Phase 5 | `05-patient-hospital-discovery-and-booking.md` | 30 km nearby hospital search, bed pricing, doctor & bed booking | Completed |
| Phase 6 | `06-receptionist-workflow.md` | Appointment triage, bed status sync, patient history, & report/prescription upload | Completed |
| Phase 7 | `07-doctor-workflow.md` | Doctor queue, patient history timeline, & structured prescription builder | Completed |
| Phase 8 | `08-pharmacy-workflow.md` | Pharmacy medicine queue & per-item/full dispense workflow | Completed |
| Phase 9 | `09-patient-records-and-hardening.md` | Patient records/prescriptions views, RBAC/IDOR security audit, & final verification | Completed |
