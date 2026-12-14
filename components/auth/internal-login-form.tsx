"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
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

interface InternalLoginFormProps {
  username: "/me.reviewer" | "/me.admin";
  title: string;
  description: string;
}

export function InternalLoginForm({
  username,
  title,
  description,
}: InternalLoginFormProps): React.JSX.Element {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: username, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }

      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Network error while verifying credentials.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="w-full max-w-md rounded-2xl border border-surface-border bg-surface py-6 ring-0">
      <CardHeader className="px-6">
        <div className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-xl border border-brand/30 bg-accent-dim px-2.5 py-1 font-mono text-[11px] text-brand">
          <ShieldCheck className="size-3.5" />
          RESTRICTED HANDLER ACCESS
        </div>
        <CardTitle className="text-xl font-semibold text-copy-primary">
          {title}
        </CardTitle>
        <CardDescription className="text-xs text-copy-muted">
          {description}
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
            <label className="text-xs font-medium text-copy-secondary">
              Handler Identifier
            </label>
            <Input
              readOnly
              value={username}
              className="h-10 rounded-xl border-surface-border bg-elevated/60 font-mono text-sm text-brand"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="handler-password"
              className="text-xs font-medium text-copy-secondary"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
              <Input
                id="handler-password"
                type={showPw ? "text" : "password"}
                required
                autoFocus
                autoComplete="current-password"
                placeholder="Enter handler password"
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

          <Button
            type="submit"
            disabled={submitting}
            className="h-10 w-full rounded-xl bg-brand font-semibold text-base text-primary-foreground hover:bg-brand/90"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Authenticating...
              </>
            ) : (
              "Authenticate"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
