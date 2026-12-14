import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function PatientAppointmentsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="My Appointments"
      description="View your doctor consultations, hospital bed bookings, unique appointment numbers (APT-...), and live receptionist approval statuses."
      phaseLabel="Phase 5 — Patient Discovery & Booking"
      plannedItems={[
        "Live status badges (PENDING, ACCEPTED, REJECTED, CANCELLED, COMPLETED).",
        "Unique appointment queue numbers and scheduled visit timestamps.",
        "One-click cancellation for pending appointments before front-desk confirmation.",
      ]}
    />
  );
}
