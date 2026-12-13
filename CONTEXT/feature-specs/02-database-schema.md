Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're adding the PostgreSQL database layer, complete HMS Prisma schema, database client singleton, and idempotent seed data.

## 1. Dependencies & Environment
- Install `prisma` and `@prisma/client` as project dependencies, and `tsx` as a dev dependency (for running `prisma/seed.ts`).
- Create `.env.example` documenting:
  - `DATABASE_URL`
  - `APP_URL`
  - OAuth placeholders (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`)
  - Optional `BLOB_READ_WRITE_TOKEN` (local upload fallback used when unset)

## 2. Prisma Schema (`prisma/schema.prisma`)
Configure `datasource db` with `provider = "postgresql"` and define:

### Enums
- `Role`: `PATIENT`, `DOCTOR`, `RECEPTIONIST`, `PHARMACY`
- `OAuthProvider`: `GOOGLE`, `FACEBOOK`
- `BedType`: `GENERAL`, `SEMI_PRIVATE`, `PRIVATE`, `ICU`, `EMERGENCY`
- `BedStatus`: `AVAILABLE`, `OCCUPIED`, `MAINTENANCE`
- `AppointmentType`: `DOCTOR`, `BED`
- `AppointmentStatus`: `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`, `COMPLETED`
- `PrescriptionStatus`: `PENDING_DISPENSE`, `PARTIALLY_DISPENSED`, `DISPENSED`
- `StaffDepartment`: `RECEPTION`, `PHARMACY`

### Models & Key Relations / Indexes
- `User` (`id`, `email` unique, `passwordHash?`, `name`, `phone?`, `role`, `isActive`, timestamps) -> relations to `Session`, `OAuthAccount`, `PasswordResetToken`, `PatientProfile`, `DoctorProfile`, `StaffProfile`, `Appointment` (as patient and as handler), `Prescription`, `MedicalReport`, `AuditLog`
- `Session` (`id`, `tokenHash` unique, `userId`, `expiresAt`, `ipAddress?`, `userAgent?`, `createdAt`) — index `[userId]`
- `OAuthAccount` (`id`, `userId`, `provider`, `providerAccountId`, `createdAt`) — unique `[provider, providerAccountId]`
- `PasswordResetToken` (`id`, `userId`, `tokenHash` unique, `expiresAt`, `usedAt?`, `createdAt`) — index `[userId]`
- `Hospital` (`id`, `name`, `slug` unique, `phone`, `email?`, `description?`, `specialties` `String[]`, `addressLine`, `area`, `city`, `state`, `postalCode`, `latitude`, `longitude`, `isConnected`, timestamps) — index `[isConnected, latitude, longitude]`
- `HospitalInviteCode` (`id`, `code` unique, `hospitalId`, `role`, `maxUses`, `usedCount`, `expiresAt?`, `isActive`, `createdAt`) — index `[hospitalId, role]`
- `Bed` (`id`, `hospitalId`, `bedNumber`, `ward?`, `type`, `pricePerDay`, `status`, timestamps) — unique `[hospitalId, bedNumber]`, index `[hospitalId, status]`
- `PatientProfile` (`id`, `userId` unique, `dateOfBirth?`, `gender?`, `bloodGroup?`, `address?`, `emergencyContact?`, `allergies?`)
- `DoctorProfile` (`id`, `userId` unique, `hospitalId`, `specialization`, `qualification`, `licenseNumber` unique, `consultationFee`, `availableDays` `String[]`, `availableSlots` `String[]`) — index `[hospitalId]`
- `StaffProfile` (`id`, `userId` unique, `hospitalId`, `department`, `employeeCode?`) — index `[hospitalId, department]`
- `Appointment` (`id`, `appointmentNumber` unique, `type`, `status`, `patientId`, `hospitalId`, `doctorId?`, `bedId?`, `scheduledAt`, `reason?`, `notes?`, `handledById?`, `handledAt?`, timestamps) — indexes `[hospitalId, status]`, `[patientId]`, `[doctorId]`
- `Prescription` (`id`, `appointmentId?`, `patientId`, `hospitalId`, `prescribedById`, `diagnosis`, `notes?`, `fileUrl?`, `status`, timestamps) — indexes `[hospitalId, status]`, `[patientId]`
- `PrescriptionItem` (`id`, `prescriptionId`, `medicineName`, `dosage`, `frequency`, `duration`, `quantity`, `instructions?`, `isDispensed`, `dispensedAt?`, `dispensedById?`) — index `[prescriptionId]`
- `MedicalReport` (`id`, `patientId`, `hospitalId`, `uploadedById`, `title`, `reportType`, `summary?`, `fileUrl`, `recordedAt`, `createdAt`) — index `[patientId]`, `[hospitalId]`
- `AuditLog` (`id`, `actorId`, `actorRole`, `action`, `entityType`, `entityId`, `metadata` `Json?`, `createdAt`) — index `[entityType, entityId]`, `[actorId]`

## 3. Database Singleton (`lib/db.ts`)
- Export a global-cached `prisma` client (`PrismaClient`) safe for Next.js development hot reload without exhausting connection pools.

## 4. Idempotent Seed Script (`prisma/seed.ts`)
Wire `prisma.seed` in `package.json` (`tsx prisma/seed.ts`) and seed:
- 4 connected hospitals with realistic coordinates: 3 clustered within 30 km of a reference city center and 1 placed >40 km away so the 30 km search boundary can be verified directly.
- Beds across all 5 `BedType` values with realistic `pricePerDay` per hospital.
- Active `HospitalInviteCode` entries for `DOCTOR`, `RECEPTIONIST`, and `PHARMACY` roles.
- Demo user accounts for all 4 roles (`PATIENT`, `DOCTOR`, `RECEPTIONIST`, `PHARMACY`) using Node `crypto.scryptSync` password hashing (`salt:hash` format compatible with Phase 3 auth) linked to Hospital 1.
- Sample `PatientProfile`, `Appointment` records, `MedicalReport`, and `Prescription` with `PrescriptionItem` rows.

### Check when done
- `npx prisma validate` succeeds
- `npx prisma generate` generates the Prisma Client cleanly
- `npx prisma migrate dev` applies the initial migration to PostgreSQL
- `npx prisma db seed` populates all hospitals, beds, invite codes, and demo accounts idempotently
- `npx --no-install tsc --noEmit` passes with zero errors
