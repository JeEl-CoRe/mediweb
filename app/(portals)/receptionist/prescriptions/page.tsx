import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function ReceptionistPrescriptionsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Upload Prescriptions & Medical Reports"
      description="Upload scanned prescriptions and lab reports for hospital patients, syncing immediately to Patient, Doctor, and Pharmacy views."
      phaseLabel="Phase 6 — Receptionist Workflow"
      plannedItems={[
        "Upload PDF/image medical reports and scanned prescriptions via Vercel Blob / local dev storage.",
        "Link uploads directly to a patient visit at your hospital.",
        "Automatic audit logging recording the uploading receptionist and timestamp.",
      ]}
    />
  );
}
