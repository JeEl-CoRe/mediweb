import * as React from "react";
import { AuthenticatedPortalLayout } from "@/components/layout/authenticated-portal-layout";

export default function ReviewerPortalLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <AuthenticatedPortalLayout requiredRole="REVIEWER">
      {children}
    </AuthenticatedPortalLayout>
  );
}
