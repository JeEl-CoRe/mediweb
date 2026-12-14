import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function DoctorPatientsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="My Patients"
      description="Inspect assigned patients' complete longitudinal clinical timeline — past appointments, medical reports, and previous prescriptions."
      phaseLabel="Phase 7 — Doctor Clinical Workflow"
      plannedItems={[
        "Search patients assigned to your practice strictly scoped by hospital and doctor profile.",
        "Full patient history drawer with allergies, blood group, lab reports, and prior visits.",
        "Quick-jump directly into creating a new prescription from a patient's chart.",
      ]}
    />
  );
}
