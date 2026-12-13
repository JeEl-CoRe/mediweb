import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getVerifiedSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/auth/constants";

async function UnauthorizedContent(): Promise<React.JSX.Element> {
  const user = await getVerifiedSession();

  return (
    <div className="w-full max-w-md rounded-2xl border border-surface-border bg-surface p-7 text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl border border-state-error/30 bg-state-error/10 text-state-error">
        <ShieldAlert className="size-6" />
      </div>
      <p className="font-mono text-xs text-state-error">403 · ACCESS DENIED</p>
      <h1 className="mt-1 text-xl font-semibold text-copy-primary">
        Restricted Portal Area
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-copy-muted">
        MediWeb HMC enforces strict role-based isolation.{" "}
        {user
          ? `Your account is verified as ${ROLE_LABELS[user.role]} and cannot access other role portals.`
          : "Sign in with an authorized account to access this workspace."}
      </p>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          href={user ? user.redirectTo : "/"}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-brand/90"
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
    <div className="flex min-h-screen items-center justify-center bg-base px-6 py-12">
      <React.Suspense
        fallback={
          <div className="h-64 w-full max-w-md animate-pulse rounded-2xl border border-surface-border bg-surface" />
        }
      >
        <UnauthorizedContent />
      </React.Suspense>
    </div>
  );
}
