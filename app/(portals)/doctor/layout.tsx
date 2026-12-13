import * as React from "react";
import { RoleLayoutGuard } from "@/components/auth/role-layout-guard";

export default function DoctorPortalLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <RoleLayoutGuard requiredRole="DOCTOR">{children}</RoleLayoutGuard>;
}
