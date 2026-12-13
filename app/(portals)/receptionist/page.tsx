import * as React from "react";
import { RolePortalPreview } from "@/components/auth/role-portal-preview";

export default function ReceptionistPortalPage(): React.JSX.Element {
  return (
    <RolePortalPreview
      role="RECEPTIONIST"
      subtitle="Front Desk Triage · Bed Allocation · Patient Records Upload"
      capabilities={[
        "Accept, reject, cancel, or update incoming doctor and bed bookings for your hospital.",
        "Sync live appointment status updates immediately to both Patient and Doctor portals.",
        "Inspect hospital patient history and past consultation records.",
        "Upload scanned prescriptions and lab reports directly to patient files.",
      ]}
    />
  );
}
