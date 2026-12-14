"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Stethoscope,
  User,
  UserCheck,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PublicAppRole } from "@/lib/auth/constants";

interface AuthPanelProps {
  showDemoAccounts: boolean;
}

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google OAuth is ready in code — add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to activate.",
  facebook_not_configured:
    "Facebook OAuth is ready in code — add FACEBOOK_CLIENT_ID and FACEBOOK_CLIENT_SECRET in .env to activate.",
  oauth_cancelled: "Social sign-in was cancelled.",
  invalid_oauth_state: "OAuth session expired or invalid. Please try again.",
  oauth_exchange_failed: "Could not complete social login. Please try again.",
  account_deactivated: "This account is deactivated. Please contact support.",
  unsupported_provider: "Unsupported social login provider.",
};

const DEMO_ACCOUNTS: ReadonlyArray<{
  label: string;
  email: string;
  role: PublicAppRole;
}> = [
  { label: "Patient", email: "patient@mediweb.local", role: "PATIENT" },
  { label: "Doctor", email: "doctor@mediweb.local", role: "DOCTOR" },
  {
    label: "Receptionist",
    email: "receptionist@mediweb.local",
    role: "RECEPTIONIST",
  },
  { label: "Pharmacy", email: "pharmacy@mediweb.local", role: "PHARMACY" },
];

const STAFF_ROLES: ReadonlyArray<{ value: Exclude<PublicAppRole, "PATIENT">; label: string }> = [
  { value: "DOCTOR", label: "Doctor" },
  { value: "RECEPTIONIST", label: "Receptionist" },
  { value: "PHARMACY", label: "Pharmacy" },
];

function evaluatePasswordRules(password: string): {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  symbol: boolean;
} {
  return {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
}

function SocialButtons(): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center">
        <div className="h-px w-full bg-surface-border" />
        <span className="bg-surface px-3 text-xs text-copy-muted whitespace-nowrap">
          or continue with
        </span>
        <div className="h-px w-full bg-surface-border" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {/* OAuth endpoints trigger external provider redirects and require full browser navigation */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/auth/oauth/google"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-surface-border bg-elevated px-3 text-xs font-medium text-copy-primary transition-colors hover:border-subtle-border hover:bg-subtle"
        >
          <svg className="size-3.5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.21 0-.42-.04-.84-.23-1.24Z"
            />
            <path
              fill="currentColor"
              d="M12.17 22c2.65 0 4.88-.88 6.51-2.39l-3.17-2.48c-.88.59-2 .94-3.34.94-2.56 0-4.74-1.73-5.51-4.06H3.39v2.56A9.83 9.83 0 0 0 12.17 22Z"
            />
            <path
              fill="currentColor"
              d="M6.66 14.01a5.9 5.9 0 0 1 0-3.79V7.66H3.39a9.83 9.83 0 0 0 0 8.91l3.27-2.56Z"
            />
            <path
              fill="currentColor"
              d="M12.17 6.16c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.21 14.82 2.23 12.17 2.23a9.83 9.83 0 0 0-8.78 5.43l3.27 2.56c.77-2.33 2.95-4.06 5.51-4.06Z"
            />
          </svg>
          Google
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/auth/oauth/facebook"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-surface-border bg-elevated px-3 text-xs font-medium text-copy-primary transition-colors hover:border-subtle-border hover:bg-subtle"
        >
          <svg className="size-3.5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.12c-.3-.04-1.31-.12-2.49-.12-2.46 0-4.15 1.5-4.15 4.26v2.34H7.36v3.2h2.79V22h3.35Z"
            />
          </svg>
          Facebook
        </a>
      </div>
    </div>
  );
}

export function AuthPanel({
  showDemoAccounts,
}: AuthPanelProps): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialMode =
    searchParams.get("mode") === "register" ? "register" : "login";
  const oauthErrorCode = searchParams.get("oauthError");
  const resetSuccess = searchParams.get("reset") === "success";

  const [tab, setTab] = React.useState<string>(initialMode);
  const [error, setError] = React.useState<string | null>(null);
  const [dismissedOAuthError, setDismissedOAuthError] = React.useState(false);
  const [infoMessage, setInfoMessage] = React.useState<string | null>(
    resetSuccess
      ? "Password reset successful. Sign in with your new password."
      : null
  );

  const activeError =
    error ??
    (!dismissedOAuthError && oauthErrorCode
      ? (OAUTH_ERROR_MESSAGES[oauthErrorCode] ?? "Authentication failed.")
      : null);
  const [submitting, setSubmitting] = React.useState(false);

  // Sign-in form state
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [showLoginPw, setShowLoginPw] = React.useState(false);

  // Register form state
  const [accountKind, setAccountKind] = React.useState<"PATIENT" | "STAFF">(
    "PATIENT"
  );
  const [staffRole, setStaffRole] =
    React.useState<Exclude<PublicAppRole, "PATIENT">>("DOCTOR");
  const [regName, setRegName] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regPhone, setRegPhone] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [showRegPw, setShowRegPw] = React.useState(false);
  const [inviteCode, setInviteCode] = React.useState("");
  const [specialization, setSpecialization] = React.useState("");
  const [qualification, setQualification] = React.useState("");
  const [licenseNumber, setLicenseNumber] = React.useState("");
  const [consultationFee, setConsultationFee] = React.useState("500");

  const pwRules = evaluatePasswordRules(regPassword);
  const selectedRole: PublicAppRole =
    accountKind === "PATIENT" ? "PATIENT" : staffRole;

  async function handleLogin(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);
    setDismissedOAuthError(true);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Sign in failed. Please check your credentials.");
        return;
      }

      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setDismissedOAuthError(true);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        name: regName,
        email: regEmail,
        phone: regPhone,
        password: regPassword,
        role: selectedRole,
      };

      if (selectedRole !== "PATIENT") {
        payload.inviteCode = inviteCode;
      }

      if (selectedRole === "DOCTOR") {
        payload.specialization = specialization;
        payload.qualification = qualification;
        payload.licenseNumber = licenseNumber;
        payload.consultationFee = Number(consultationFee) || 500;
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Registration failed. Please review your details.");
        return;
      }

      router.push(data.redirectTo ?? "/");
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(email: string): void {
    setTab("login");
    setError(null);
    setDismissedOAuthError(true);
    setLoginEmail(email);
    setLoginPassword("Password@123");
  }

  return (
    <Card className="w-full rounded-2xl border border-surface-border bg-surface py-6 shadow-2xl ring-0">
      <CardHeader className="px-6 pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl font-semibold text-copy-primary">
              {tab === "login" ? "Portal Sign In" : "Create Account"}
            </CardTitle>
            <CardDescription className="mt-1 text-xs text-copy-muted">
              {tab === "login"
                ? "Automatically routes you to your isolated role workspace."
                : "Public registration for Patients · Invite code required for Hospital Staff."}
            </CardDescription>
          </div>
          <span className="inline-flex items-center gap-1 rounded-xl border border-surface-border bg-accent-dim px-2.5 py-1 text-[11px] font-medium text-brand">
            <ShieldCheck className="size-3.5" />
            RBAC
          </span>
        </div>
      </CardHeader>

      <CardContent className="px-6 pt-3">
        {activeError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-state-error/40 bg-state-error/10 px-3.5 py-2.5 text-xs text-state-error"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{activeError}</span>
          </div>
        )}

        {infoMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-state-success/40 bg-state-success/10 px-3.5 py-2.5 text-xs text-state-success">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span>{infoMessage}</span>
          </div>
        )}

        <Tabs
          value={tab}
          onValueChange={(nextValue) => {
            setTab(String(nextValue));
            setError(null);
            setDismissedOAuthError(true);
          }}
          className="w-full"
        >
          <TabsList className="mb-4 grid h-10 w-full grid-cols-2 rounded-xl bg-elevated p-1">
            <TabsTrigger
              value="login"
              className="rounded-lg text-xs font-medium"
            >
              Sign In
            </TabsTrigger>
            <TabsTrigger
              value="register"
              className="rounded-lg text-xs font-medium"
            >
              Create Account
            </TabsTrigger>
          </TabsList>

          {/* SIGN IN */}
          <TabsContent value="login" className="space-y-4">
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
                  <Input
                    id="login-email"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="you@hospital.org"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="h-10 rounded-xl border-surface-border bg-elevated pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-brand hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-copy-muted" />
                  <Input
                    id="login-password"
                    type={showLoginPw ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="h-10 rounded-xl border-surface-border bg-elevated pr-10 pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                  />
                  <button
                    type="button"
                    aria-label={showLoginPw ? "Hide password" : "Show password"}
                    onClick={() => setShowLoginPw((v) => !v)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-copy-muted hover:text-copy-primary"
                  >
                    {showLoginPw ? (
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
                    Verifying Session...
                  </>
                ) : (
                  "Sign In to Portal"
                )}
              </Button>
            </form>

            <SocialButtons />

            {showDemoAccounts && (
              <div className="rounded-xl border border-surface-border bg-elevated/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[11px] text-copy-muted">
                    DEV QUICK-FILL (Password@123)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DEMO_ACCOUNTS.map((demo) => (
                    <button
                      key={demo.role}
                      type="button"
                      onClick={() => fillDemo(demo.email)}
                      className="rounded-lg border border-surface-border bg-surface px-2 py-1.5 text-[11px] font-medium text-copy-secondary transition-colors hover:border-brand/50 hover:text-brand"
                    >
                      {demo.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* REGISTER */}
          <TabsContent value="register" className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAccountKind("PATIENT")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  accountKind === "PATIENT"
                    ? "border-brand bg-accent-dim text-brand"
                    : "border-surface-border bg-elevated text-copy-secondary hover:border-subtle-border"
                }`}
              >
                <User className="size-3.5" />
                Patient (Public)
              </button>
              <button
                type="button"
                onClick={() => setAccountKind("STAFF")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  accountKind === "STAFF"
                    ? "border-brand bg-accent-dim text-brand"
                    : "border-surface-border bg-elevated text-copy-secondary hover:border-subtle-border"
                }`}
              >
                <UserCheck className="size-3.5" />
                Hospital Staff
              </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-3">
              {accountKind === "STAFF" && (
                <div className="space-y-2.5 rounded-xl border border-surface-border bg-elevated/60 p-3">
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-copy-secondary">
                      Staff Role
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {STAFF_ROLES.map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          onClick={() => setStaffRole(item.value)}
                          className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                            staffRole === item.value
                              ? "border-brand bg-accent-dim text-brand"
                              : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="reg-invite"
                      className="text-xs font-medium text-copy-secondary"
                    >
                      Hospital Invite Code
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                      <Input
                        id="reg-invite"
                        required
                        placeholder="e.g. DOC-APOLLO-2026"
                        value={inviteCode}
                        onChange={(e) =>
                          setInviteCode(e.target.value.toUpperCase())
                        }
                        className="h-9 rounded-xl border-surface-border bg-surface pl-9 font-mono text-xs uppercase text-copy-primary placeholder:text-copy-faint"
                      />
                    </div>
                  </div>

                  {staffRole === "DOCTOR" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <Input
                        required
                        placeholder="Specialization (e.g. Cardiology)"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        className="h-9 rounded-xl border-surface-border bg-surface text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                      <Input
                        required
                        placeholder="Qualification (e.g. MD)"
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        className="h-9 rounded-xl border-surface-border bg-surface text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                      <Input
                        required
                        placeholder="Medical License Number"
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        className="h-9 rounded-xl border-surface-border bg-surface font-mono text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                      <Input
                        type="number"
                        min={0}
                        placeholder="Consultation Fee"
                        value={consultationFee}
                        onChange={(e) => setConsultationFee(e.target.value)}
                        className="h-9 rounded-xl border-surface-border bg-surface text-xs text-copy-primary placeholder:text-copy-faint"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="reg-name"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                    <Input
                      id="reg-name"
                      required
                      autoComplete="name"
                      placeholder="Full name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className="h-9 rounded-xl border-surface-border bg-elevated pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="reg-phone"
                    className="text-xs font-medium text-copy-secondary"
                  >
                    Phone (optional)
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                    <Input
                      id="reg-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+91-98765..."
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      className="h-9 rounded-xl border-surface-border bg-elevated pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-email"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                  <Input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="h-9 rounded-xl border-surface-border bg-elevated pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-password"
                  className="text-xs font-medium text-copy-secondary"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
                  <Input
                    id="reg-password"
                    type={showRegPw ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    placeholder="Create a strong password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="h-9 rounded-xl border-surface-border bg-elevated pr-9 pl-9 text-sm text-copy-primary placeholder:text-copy-faint"
                  />
                  <button
                    type="button"
                    aria-label={showRegPw ? "Hide password" : "Show password"}
                    onClick={() => setShowRegPw((v) => !v)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-copy-muted hover:text-copy-primary"
                  >
                    {showRegPw ? (
                      <EyeOff className="size-3.5" />
                    ) : (
                      <Eye className="size-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px]">
                  {[
                    { ok: pwRules.length, label: "8+ chars" },
                    { ok: pwRules.upper, label: "Uppercase" },
                    { ok: pwRules.lower, label: "Lowercase" },
                    { ok: pwRules.digit, label: "Number" },
                    { ok: pwRules.symbol, label: "Symbol" },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      className={`rounded-md px-1.5 py-0.5 font-mono ${
                        rule.ok
                          ? "bg-state-success/15 text-state-success"
                          : "bg-elevated text-copy-faint"
                      }`}
                    >
                      {rule.label}
                    </span>
                  ))}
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
                    Creating Account...
                  </>
                ) : accountKind === "PATIENT" ? (
                  "Create Patient Account"
                ) : (
                  <>
                    <Stethoscope className="size-4" />
                    Register as {staffRole.charAt(0) + staffRole.slice(1).toLowerCase()}
                  </>
                )}
              </Button>
            </form>

            {accountKind === "PATIENT" && <SocialButtons />}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
