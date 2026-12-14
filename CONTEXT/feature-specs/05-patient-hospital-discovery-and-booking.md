Read `AGENTS.md` and all `CONTEXT/` files before starting.

We're building the live-location-first 30 km nearby connected-hospital discovery experience, hospital detail view (doctors & bed pricing), doctor/bed appointment booking, and Patient My Appointments tracking.

## 1. Reverse Geocoding & 30 km Discovery Backend
- Update `lib/geo.ts` with `reverseGeocodeCoordinates(latitude, longitude)` (OpenStreetMap Nominatim `/reverse` returning readable `"Area, City"` label with coordinate fallback).
- Create `lib/services/patient-discovery.ts`:
  - `findNearbyConnectedHospitals()` — Queries ONLY `isConnected: true` AND `approvalStatus: "APPROVED"` hospitals. Supports live `(lat, lng)` or manual `area` string, bounding-box pre-filter + exact Haversine `<= 30 km` (or `expand: true` to search beyond 30 km), specialty and keyword filters, sorted nearest-first with exact `distanceKm`, doctor count, available bed count, and starting `pricePerDay`.
  - `getApprovedHospitalDetail(id)` — Returns full hospital details, doctors (specialization, qualification, consultation fee, days/slots), and beds (bedNumber, ward, type, pricePerDay, status) strictly for `APPROVED` + `isConnected: true` hospitals.
- Create `GET /api/hospitals/nearby` and `GET /api/hospitals/[id]` guarded by `requireApiRole(["PATIENT"])`.

## 2. Appointment Booking Backend (Strict Single-Patient Isolation)
- Create `lib/validators/appointment.ts` (`createAppointmentSchema` for `DOCTOR` and `BED` bookings).
- Create `lib/services/patient-appointments.ts`:
  - `createPatientAppointment()` — Always derives `patientId` from verified session, validates approved connected hospital + doctor belonging to hospital OR `AVAILABLE` bed belonging to hospital, generates unique `APT-YYYY-XXXX` token atomically inside Prisma `$transaction`, creates `PENDING` appointment, and writes `AuditLog`.
  - `listPatientAppointments(patientId)` — Strictly `where: { patientId }`.
  - `cancelPatientAppointment(appointmentId, patientId)` — Verifies ownership (`patientId`), only allows cancelling while `PENDING`, updates status to `CANCELLED`, and writes `AuditLog`.
- Create `GET/POST /api/appointments` and `PATCH /api/appointments/[id]/cancel` guarded by `requireApiRole(["PATIENT"])` + CSRF check.

## 3. Patient Portal UI
- `/patient` (`components/patient/hospital-discovery.tsx`) — Live-location-first discovery auto-requesting browser GPS on open, displaying live area pill (`Live: <Area, City> · Within 30 km`), seamless Area / PIN fallback when GPS is denied, specialty filters, hospital search, and `"Search Beyond 30 km"` toggle.
- `/patient/hospitals/[id]` (`components/patient/hospital-detail-client.tsx`) — Hospital overview + `Doctors` & `Hospital Beds` tabs + `Dialog` booking modals returning the new `APT-...` appointment number.
- `/patient/appointments` (`components/patient/appointments-list.tsx`) — Filterable appointment list displaying `APT-...` tokens, hospital/doctor/bed details, pricing, status badges, and `"Cancel Request"` for `PENDING` bookings.

### Check when done
- Live coordinate search (`<= 30 km`) returns only approved hospitals within 30 km sorted nearest-first, excludes hospitals >30 km and excludes `PENDING_REVIEW` hospitals; `expand=true` returns >30 km approved hospitals while still excluding `PENDING_REVIEW`.
- Doctor & Bed booking create unique `APT-...` numbers with `PENDING` status; invalid doctor/unavailable bed rejected (`400`).
- Cross-patient IDOR blocked (`Patient B` sees `0` of `Patient A`'s appointments and receives `404` trying to cancel `Patient A`'s booking); non-patients receive `403`.
- `npx --no-install tsc --noEmit`, `npm run lint`, and `npm run build` pass cleanly.
