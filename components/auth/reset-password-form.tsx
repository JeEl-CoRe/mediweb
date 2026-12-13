"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function ResetPasswordForm(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError("Reset token is missing from the URL.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Unable to reset password.");
        return;
      }

      router.push("/?reset=success");
      router.refresh();
    } catch {
      setError("Network error while resetting password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md rounded-2xl border border-surface-border bg-surface py-6 ring-0">
      <CardHeader className="px-6">
        <CardTitle className="text-xl text-copy-primary">
          Set a New Password
        </CardTitle>
        <CardDescription className="text-xs text-copy-muted">
          Updating your password automatically signs out all active sessions for
          security.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 px-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-state-error/40 bg-state-error/10 px-3.5 py-2.5 text-xs text-state-error"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="new-password"
              className="text-xs font-medium text-copy-secondary"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
              <Input
                id="new-password"
                type={showPw ? "text" : "password"}
                required
                autoComplete="new-password"
                placeholder="Min 8 chars, upper, lower, number, symbol"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated pr-10 pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
              />
              <button
                type="button"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-copy-muted hover:text-copy-primary"
              >
                {showPw ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirm-password"
              className="text-xs font-medium text-copy-secondary"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
              <Input
                id="confirm-password"
                type={showPw ? "text" : "password"}
                required
                autoComplete="new-password"
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-10 rounded-xl border-surface-border bg-elevated pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-xl bg-brand font-semibold text-base text-primary-foreground hover:bg-brand/90"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Updating Password...
              </>
            ) : (
              "Update Password"
            )}
          </Button>
        </form>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-copy-muted hover:text-brand"
        >
          <ArrowLeft className="size-3.5" />
          Back to Sign In
        </Link>
      </CardContent>
    </Card>
  );
}
