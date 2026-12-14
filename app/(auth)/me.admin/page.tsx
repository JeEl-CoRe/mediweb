import * as React from "react";
import { InternalLoginForm } from "@/components/auth/internal-login-form";

export default function AdminAccessPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-6 py-12">
      <InternalLoginForm
        username="/me.admin"
        title="Platform Administrator"
        description="Sign in to oversee MediWeb HMC hospitals, verification decisions, and security audit logs."
      />
    </div>
  );
}
