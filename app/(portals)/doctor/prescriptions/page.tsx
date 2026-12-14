import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function DoctorPrescriptionsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Doctor Prescriptions"
      description="Create structured medicine lists and upload prescription files that route automatically to your hospital's Pharmacy queue."
      phaseLabel="Phase 7 — Doctor Clinical Workflow"
      plannedItems={[
        "Structured medicine builder (medicine name, dosage, frequency, duration, quantity).",
        "Optional prescription scan/PDF attachment stored securely via Blob storage.",
        "Live pharmacy dispense tracking for every issued prescription.",
      ]}
    />
  );
}
