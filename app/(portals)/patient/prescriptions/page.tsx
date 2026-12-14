import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function PatientPrescriptionsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Prescriptions & Medicine Status"
      description="Inspect doctor-prescribed medicine lists, dosage instructions, uploaded scans, and real-time pharmacy dispensing status."
      phaseLabel="Phase 9 — Patient Records & Hardening"
      plannedItems={[
        "Structured dosage, frequency, duration, and quantity breakdown per medicine.",
        "Live Pharmacy dispense status (Pending, Partially Dispensed, Dispensed).",
        "Attached prescription scan/PDF download when uploaded by Doctor or Receptionist.",
      ]}
    />
  );
}
