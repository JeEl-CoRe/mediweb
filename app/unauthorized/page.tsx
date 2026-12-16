import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getVerifiedSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/constants";

async function UnauthorizedContent(): Promise<React.JSX.Element> {
  const user = await getVerifiedSession();

  return (
    <div className="glass-card w-full max-w-md p-8 text-center">
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full border border-[#E11D48]/30 bg-[#FFE4E6]/80 text-[#E11D48]">
        <ShieldAlert className="size-6" />
      </div>
      <p className="font-mono text-xs font-medium text-[#E11D48]">
        403 · ACCESS DENIED
      </p>
      <h1 className="editorial-heading mt-1">Restricted Portal Area</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#475569]">
        MediWeb HMC enforces strict role-based isolation.{" "}
        {user
          ? `Your account is verified as ${ROLE_LABELS[user.role]} and cannot access other role portals.`
          : "Sign in with an authorized account to access this workspace."}
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          href={user ? user.redirectTo : "/"}
          className="glass-btn-primary h-11 w-full px-6 text-sm"
        >
          {user
            ? `Return to ${ROLE_LABELS[user.role]} Portal`
            : "Go to Sign In"}
        </Link>
      </div>
    </div>
  );
}

export default function UnauthorizedPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 py-12">
      <React.Suspense
        fallback={
          <div className="glass-card h-64 w-full max-w-md animate-pulse" />
        }
      >
        <UnauthorizedContent />
      </React.Suspense>
    </div>
  );
}
