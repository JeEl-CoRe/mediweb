import * as React from "react";
import { RolePortalPreview } from "@/components/auth/role-portal-preview";

export default function PatientPortalPage(): React.JSX.Element {
  return (
    <RolePortalPreview
      role="PATIENT"
      subtitle="Connected Hospital Search (30 km) · Appointments · Medical Records"
      capabilities={[
        "Search connected hospitals within 30 km of your area or current GPS location.",
        "Book doctor consultations or hospital beds with transparent per-day pricing.",
        "Track your appointment token numbers and live receptionist approval status.",
        "View past medical reports, doctor prescriptions, and pharmacy dispense status.",
      ]}
    />
  );
}
