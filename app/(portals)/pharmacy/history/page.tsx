import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function PharmacyHistoryPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Dispense History"
      description="Audited record of all completed and partially dispensed prescriptions fulfilled by your hospital pharmacy."
      phaseLabel="Phase 8 — Pharmacy Workflow"
      plannedItems={[
        "Filter fulfilled prescriptions by date, patient, or prescribing doctor.",
        "Inspect per-item pharmacist verification timestamps.",
        "Strictly scoped to your connected hospital's dispensary.",
      ]}
    />
  );
}
