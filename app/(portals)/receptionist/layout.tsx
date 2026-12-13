import * as React from "react";
import { RoleLayoutGuard } from "@/components/auth/role-layout-guard";

export default function ReceptionistPortalLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <RoleLayoutGuard requiredRole="RECEPTIONIST">{children}</RoleLayoutGuard>
  );
}
