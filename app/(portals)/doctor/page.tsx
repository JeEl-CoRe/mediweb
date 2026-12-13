import * as React from "react";
import { RolePortalPreview } from "@/components/auth/role-portal-preview";

export default function DoctorPortalPage(): React.JSX.Element {
  return (
    <RolePortalPreview
      role="DOCTOR"
      subtitle="Consultation Schedule · Patient Clinical History · Prescriptions"
      capabilities={[
        "Review receptionist-confirmed appointments strictly scoped to your practice.",
        "Inspect complete patient medical history, past reports, and previous prescriptions.",
        "Create structured medicine orders and upload prescription files.",
        "Automatically route prescribed medicines to your hospital's Pharmacy queue.",
      ]}
    />
  );
}
