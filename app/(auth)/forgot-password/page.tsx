import * as React from "react";
import { Activity } from "lucide-react";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-base px-6 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-xl border border-brand/30 bg-accent-dim text-brand">
          <Activity className="size-5" />
        </div>
        <span className="text-base font-semibold text-copy-primary">
          MediWeb HMC
        </span>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
