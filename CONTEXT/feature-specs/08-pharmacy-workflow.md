# Feature Spec 08 — Pharmacy Workflow (Unified Patient Order Template + Out-of-Stock Hold)

## Goal
Deliver the complete, hospital-scoped Pharmacy dispensing interface on `/pharmacy` and `/pharmacy/history` with live auto-sync, presenting **all medicines for one patient order inside a single unified template** with a per-medicine **Out of Stock** tick checkbox and **one single `Dispense This Order` button** at the bottom (enabled only when zero medicines are ticked Out of Stock).

## Scope & RBAC Boundaries
- **Allowed Role:** `PHARMACY` only (4-layer enforcement: `proxy.ts`, `requireRole("PHARMACY")`, `requireApiRole(["PHARMACY"])`, and Prisma service-layer scoping strictly by `session.hospitalId`).
- **Strict Hospital Isolation (IDOR Prevention):**
  - Pharmacists can ONLY view, toggle stock status on, and dispense orders where `prescription.hospitalId === session.hospitalId`.
  - Cross-hospital attempts return `404`.
  - Private file access (`/api/files/[filename]`) allows same-hospital `PHARMACY` users to inspect prescription attachments ONLY (never lab `MedicalReport` files, and never foreign hospitals' files — enforced with `403`).

## Schema Addition
- Migration `20261215100000_prescription_item_out_of_stock` adds `PrescriptionItem.isOutOfStock Boolean @default(false)` so out-of-stock ticks persist in PostgreSQL and sync live to both the Pharmacy queue and Doctor portal.

## API Routes
1. `GET /api/pharmacy/prescriptions?view=queue|history|all` — Returns hospital-scoped patient orders with all medicines in one payload, `hasOutOfStock` / `outOfStockCount` flags, and live KPI `summary` (`pendingOrders`, `outOfStockOrders`, `pendingItems`, `completedOrders`).
2. `PATCH /api/pharmacy/prescriptions/[id]/items/[itemId]/out-of-stock` — Toggles `{ isOutOfStock: boolean }` on a single medicine item, updates order hold state, and logs `PHARMACY_ITEM_MARKED_OUT_OF_STOCK` / `PHARMACY_ITEM_RESTOCKED` in `AuditLog`.
3. `PATCH /api/pharmacy/prescriptions/[id]/dispense` — Single order-level dispense action: rejects with `409 Conflict` if any medicine in the order is ticked Out of Stock; otherwise atomically marks all medicines `isDispensed: true` + `Prescription.status = DISPENSED` + `AuditLog` (`PHARMACY_ORDER_DISPENSED`) and moves the order to `/pharmacy/history`.

## Verification Criteria
- `tsc --noEmit`, `npm run lint` (0 errors, 0 warnings), and `npm run build` pass cleanly.
- Live integration & IDOR suite verifies:
  1. `/pharmacy` renders the unified Patient Medicine Orders template (`200`) and old single-dispense route returns `404`.
  2. Ticking a medicine Out of Stock persists (`200`), syncs `isOutOfStock: true` live to Doctor `/api/doctor/prescriptions`, and blocks `Dispense This Order` with `409 Conflict`.
  3. Unticking Out of Stock unlocks `Dispense This Order` (`200`), fulfilling all medicines in one action, moving the order to `/pharmacy/history`, and syncing `DISPENSED` live to Doctor.
  4. Cross-hospital IDOR (Medistar pharmacist vs Apollo order) strictly returns `404`.
