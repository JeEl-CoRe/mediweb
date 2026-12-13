import * as React from "react";
import { RoleLayoutGuard } from "@/components/auth/role-layout-guard";

export default function PatientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <RoleLayoutGuard requiredRole="PATIENT">{children}</RoleLayoutGuard>;
}
