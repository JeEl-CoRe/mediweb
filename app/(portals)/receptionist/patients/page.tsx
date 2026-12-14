import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function ReceptionistPatientsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Hospital Patients Directory"
      description="View patient profiles and historical visit data strictly scoped to your connected hospital."
      phaseLabel="Phase 6 — Receptionist Workflow"
      plannedItems={[
        "Search hospital patients by name, email, or appointment number.",
        "Inspect past appointments, uploaded reports, and active prescriptions.",
        "Open patient detail timelines without exposing records from other hospitals.",
      ]}
    />
  );
}
