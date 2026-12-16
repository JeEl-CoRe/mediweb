"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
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

export function ForgotPasswordForm(): React.JSX.Element {
  const [email, setEmail] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = React.useState<string | null>(null);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setDevResetUrl(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        devResetUrl?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Unable to process password reset request.");
        return;
      }

      setMessage(
        data.message ??
          "If an account exists for that email, reset instructions were sent."
      );
      if (data.devResetUrl) {
        setDevResetUrl(data.devResetUrl);
      }
    } catch {
      setError("Network error while requesting password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md rounded-2xl border border-surface-border bg-surface py-6 ring-0">
      <CardHeader className="px-6">
        <CardTitle className="text-xl text-copy-primary">
          Reset Your Password
        </CardTitle>
        <CardDescription className="text-xs text-copy-muted">
          Enter your registered email and we&apos;ll issue a single-use 30-minute
          reset link.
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

        {message && (
          <div className="space-y-2 rounded-xl border border-state-success/40 bg-state-success/10 px-3.5 py-3 text-xs text-state-success">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>{message}</span>
            </div>
            {devResetUrl && (
              <div className="rounded-lg border border-surface-border bg-soft-ice/80 p-2.5 text-copy-secondary">
                <p className="mb-1 font-mono text-[10px] text-copy-muted">
                  DEV RESET LINK (local mode only):
                </p>
                <a
                  href={devResetUrl}
                  className="break-all font-mono text-[11px] text-brand underline"
                >
                  {devResetUrl}
                </a>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="text-xs font-medium text-copy-secondary"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
              <Input
                id="forgot-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@hospital.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                Issuing Reset Link...
              </>
            ) : (
              "Send Reset Link"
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
