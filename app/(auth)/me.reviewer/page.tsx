import * as React from "react";
import { InternalLoginForm } from "@/components/auth/internal-login-form";

export default function ReviewerAccessPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-6 py-12">
      <InternalLoginForm
        username="/me.reviewer"
        title="Hospital Verification Reviewer"
        description="Sign in to inspect pending hospital license photos and manually grant or reject network access."
      />
    </div>
  );
}
