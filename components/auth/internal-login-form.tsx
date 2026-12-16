"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";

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
    <div className="glass-card w-full max-w-md space-y-5 p-7">
      <header className="space-y-2">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#00685F]/30 bg-[#E6F4F1]/80 px-3 py-1 font-mono text-[11px] font-medium text-[#003732]">
          <ShieldCheck className="size-3.5 text-[#00685F]" />
          RESTRICTED HANDLER ACCESS
        </div>
        <h1 className="editorial-heading">{title}</h1>
        <p className="text-xs leading-relaxed text-[#475569]">{description}</p>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/30 bg-[#FFE4E6]/80 px-4 py-3 text-xs font-bold text-[#881337]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#0F172A]">
            Handler Identifier
          </label>
          <input
            readOnly
            value={username}
            className="glass-input h-11 w-full px-4 font-mono text-sm font-medium text-[#00685F]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="handler-password"
            className="text-xs font-bold text-[#0F172A]"
          >
            Password
          </label>
          <div className="relative flex items-center">
            <Lock className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
            <input
              id="handler-password"
              type={showPw ? "text" : "password"}
              required
              autoFocus
              autoComplete="current-password"
              placeholder="Enter handler password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="glass-input h-11 w-full pr-11 pl-10 text-sm"
            />
            <button
              type="button"
              aria-label={showPw ? "Hide password" : "Show password"}
              onClick={() => setShowPw((v) => !v)}
              className="absolute right-2 inline-flex size-8 items-center justify-center rounded-full text-[#475569] hover:bg-white/50 hover:text-[#0F172A]"
            >
              {showPw ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="glass-btn-primary h-12 w-full px-6 text-sm"
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Authenticating...</span>
            </>
          ) : (
            <>
              <span>Authenticate</span>
              <ArrowRight className="size-4" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
