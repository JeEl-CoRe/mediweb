import * as React from "react";
import { AuthenticatedPortalLayout } from "@/components/layout/authenticated-portal-layout";

export default function PatientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <AuthenticatedPortalLayout requiredRole="PATIENT">
      {children}
    </AuthenticatedPortalLayout>
  );
}
