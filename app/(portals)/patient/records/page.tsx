import * as React from "react";
import { SectionPlaceholder } from "@/components/layout/section-placeholder";

export default function PatientRecordsPage(): React.JSX.Element {
  return (
    <SectionPlaceholder
      title="Medical Reports"
      description="Access lab reports, diagnostic PDFs, and clinical summaries uploaded by your connected hospitals."
      phaseLabel="Phase 9 — Patient Records & Hardening"
      plannedItems={[
        "Chronological medical report history strictly scoped to your patient account.",
        "Direct file download/preview links stored via Vercel Blob / local storage.",
        "Hospital & uploading staff provenance metadata for every clinical document.",
      ]}
    />
  );
}
