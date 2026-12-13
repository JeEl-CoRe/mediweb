import * as React from "react";
import { RolePortalPreview } from "@/components/auth/role-portal-preview";

export default function PharmacyPortalPage(): React.JSX.Element {
  return (
    <RolePortalPreview
      role="PHARMACY"
      subtitle="Hospital Medicine Queue · Dispense Verification"
      capabilities={[
        "Receive structured medicine lists sent by doctors in your connected hospital.",
        "Filter prescriptions by Pending, Partially Dispensed, and Dispensed status.",
        "Dispense individual items or complete orders with audited pharmacist timestamps.",
        "Sync dispensing status live back to Patient and Doctor portals.",
      ]}
    />
  );
}
