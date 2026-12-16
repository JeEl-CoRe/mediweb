"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Stethoscope,
  User,
  UserCheck,
} from "lucide-react";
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
    label: "Reception",
    email: "receptionist@mediweb.local",
    role: "RECEPTIONIST",
  },
  { label: "Pharmacy", email: "pharmacy@mediweb.local", role: "PHARMACY" },
];

const STAFF_ROLES: ReadonlyArray<{
  value: Exclude<PublicAppRole, "PATIENT">;
  label: string;
}> = [
  { value: "DOCTOR", label: "Doctor" },
  { value: "RECEPTIONIST", label: "Reception" },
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
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-white/70" />
        <span className="px-3 text-xs font-bold text-[#475569]">
          or continue with
        </span>
        <div className="flex-grow border-t border-white/70" />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {/* OAuth endpoints trigger external provider redirects and require full browser navigation */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/auth/oauth/google"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/80 bg-white/35 px-4 py-2.5 text-sm font-bold text-[#0F172A] shadow-sm backdrop-blur-xl transition-colors duration-150 hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F]"
        >
          <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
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
          <span>Google</span>
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/auth/oauth/facebook"
          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/80 bg-[#E7F2FF]/45 px-4 py-2.5 text-sm font-bold text-[#0F172A] shadow-sm backdrop-blur-xl transition-colors duration-150 hover:bg-[#E7F2FF]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F]"
        >
          <svg
            className="size-4 text-[#0284C7]"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.55c0-.93.26-1.56 1.59-1.56h1.7V4.12c-.3-.04-1.31-.12-2.49-.12-2.46 0-4.15 1.5-4.15 4.26v2.34H7.36v3.2h2.79V22h3.35Z"
            />
          </svg>
          <span>Facebook</span>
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

  async function handleLogin(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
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
    <div className="glass-card flex w-full flex-col gap-5 p-6 lg:p-8">
      <header className="flex flex-col gap-1">
        <h2 className="editorial-heading">
          {tab === "login" ? "Portal Sign In" : "Create Portal Account"}
        </h2>
        <p className="text-sm text-[#475569]">
          {tab === "login"
            ? "Automatically routes you to your isolated role workspace."
            : "Patients register instantly; hospital staff use a verified invite code."}
        </p>
      </header>

      {activeError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/30 bg-[#FFE4E6]/80 px-4 py-3 text-xs font-bold text-[#881337] backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
          <span>{activeError}</span>
        </div>
      )}

      {infoMessage && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/30 bg-[#E6F4F1]/85 px-4 py-3 text-xs font-bold text-[#003732] backdrop-blur-md">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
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
        <TabsList className="mb-5 grid h-11 w-full grid-cols-2 rounded-full border border-white/75 bg-white/25 p-1 backdrop-blur-lg">
          <TabsTrigger
            value="login"
            className="rounded-full text-sm font-bold text-[#475569] data-[state=active]:border data-[state=active]:border-white/90 data-[state=active]:bg-white/70 data-[state=active]:text-[#0F172A] data-[state=active]:shadow-sm"
          >
            Sign In
          </TabsTrigger>
          <TabsTrigger
            value="register"
            className="rounded-full text-sm font-bold text-[#475569] data-[state=active]:border data-[state=active]:border-white/90 data-[state=active]:bg-white/70 data-[state=active]:text-[#0F172A] data-[state=active]:shadow-sm"
          >
            Create Account
          </TabsTrigger>
        </TabsList>

        {/* SIGN IN */}
        <TabsContent value="login" className="space-y-4">
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="text-xs font-bold text-[#0F172A]"
              >
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
                <input
                  id="login-email"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="you@hospital.org"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="glass-input h-11 w-full pr-4 pl-10 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="text-xs font-bold text-[#0F172A]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-bold text-[#003732] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative flex items-center">
                <Lock className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
                <input
                  id="login-password"
                  type={showLoginPw ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="glass-input h-11 w-full pr-11 pl-10 text-sm"
                />
                <button
                  type="button"
                  aria-label={showLoginPw ? "Hide password" : "Show password"}
                  onClick={() => setShowLoginPw((v) => !v)}
                  className="absolute right-2 inline-flex size-8 items-center justify-center rounded-full text-[#475569] transition-colors hover:bg-white/50 hover:text-[#0F172A]"
                >
                  {showLoginPw ? (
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
                  <span>Verifying Session...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Portal</span>
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </form>

          <SocialButtons />

          {showDemoAccounts && (
            <div className="flex flex-col gap-2 rounded-2xl border border-white/75 bg-[#E6F4F1]/45 p-3 backdrop-blur-lg">
              <span className="font-mono text-[11px] font-medium text-[#475569]">
                DEV QUICK-FILL (Password@123)
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {DEMO_ACCOUNTS.map((demo) => (
                  <button
                    key={demo.role}
                    type="button"
                    onClick={() => fillDemo(demo.email)}
                    className="rounded-lg border border-white/80 bg-white/45 px-2 py-1.5 text-xs font-bold text-[#0F172A] backdrop-blur-md transition-colors hover:border-[#00685F]/50 hover:bg-[#E6F4F1]/80 hover:text-[#00685F]"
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
              className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-bold transition-all ${
                accountKind === "PATIENT"
                  ? "border-[#00685F]/40 bg-[#00685F]/85 text-white shadow-sm"
                  : "border-white/80 bg-white/35 text-[#0F172A] hover:bg-white/60"
              }`}
            >
              <User className="size-3.5" />
              Patient (Public)
            </button>
            <button
              type="button"
              onClick={() => setAccountKind("STAFF")}
              className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-bold transition-all ${
                accountKind === "STAFF"
                  ? "border-[#00685F]/40 bg-[#00685F]/85 text-white shadow-sm"
                  : "border-white/80 bg-white/35 text-[#0F172A] hover:bg-white/60"
              }`}
            >
              <UserCheck className="size-3.5" />
              Hospital Staff
            </button>
          </div>

          <form onSubmit={handleRegister} className="space-y-3.5">
            {accountKind === "STAFF" && (
              <div className="space-y-3 rounded-2xl border border-white/80 bg-white/35 p-3.5 backdrop-blur-md">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[#0F172A]">
                    Select Staff Role
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {STAFF_ROLES.map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setStaffRole(item.value)}
                        className={`rounded-full border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                          staffRole === item.value
                            ? "border-[#00685F]/40 bg-[#00685F]/85 text-white shadow-sm"
                            : "border-white/80 bg-white/45 text-[#475569] hover:text-[#0F172A]"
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
                    className="text-xs font-bold text-[#0F172A]"
                  >
                    Hospital Staff Invite Code
                  </label>
                  <div className="relative flex items-center">
                    <KeyRound className="pointer-events-none absolute left-3 size-3.5 text-[#475569]" />
                    <input
                      id="reg-invite"
                      required
                      placeholder="e.g. DOC-APOLLO-2026"
                      value={inviteCode}
                      onChange={(e) =>
                        setInviteCode(e.target.value.toUpperCase())
                      }
                      className="glass-input h-10 w-full pr-3 pl-9 font-mono text-xs uppercase"
                    />
                  </div>
                </div>

                {staffRole === "DOCTOR" && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      required
                      placeholder="Specialization (e.g. Cardiology)"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="glass-input h-9 px-3 text-xs"
                    />
                    <input
                      required
                      placeholder="Qualification (e.g. MD)"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      className="glass-input h-9 px-3 text-xs"
                    />
                    <input
                      required
                      placeholder="Medical License Number"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      className="glass-input h-9 px-3 font-mono text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Consultation Fee (₹)"
                      value={consultationFee}
                      onChange={(e) => setConsultationFee(e.target.value)}
                      className="glass-input h-9 px-3 text-xs"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="reg-name"
                  className="text-xs font-bold text-[#0F172A]"
                >
                  Full Name
                </label>
                <div className="relative flex items-center">
                  <User className="pointer-events-none absolute left-3 size-3.5 text-[#475569]" />
                  <input
                    id="reg-name"
                    required
                    autoComplete="name"
                    placeholder="Aarav Patel"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="glass-input h-10 w-full pr-3 pl-9 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-phone"
                  className="text-xs font-bold text-[#0F172A]"
                >
                  Phone (optional)
                </label>
                <div className="relative flex items-center">
                  <Phone className="pointer-events-none absolute left-3 size-3.5 text-[#475569]" />
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91-98765..."
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="glass-input h-10 w-full pr-3 pl-9 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-email"
                className="text-xs font-bold text-[#0F172A]"
              >
                Email Address
              </label>
              <div className="relative flex items-center">
                <Mail className="pointer-events-none absolute left-3 size-3.5 text-[#475569]" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="aarav.patel@email.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="glass-input h-10 w-full pr-3 pl-9 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-password"
                className="text-xs font-bold text-[#0F172A]"
              >
                Create Password
              </label>
              <div className="relative flex items-center">
                <Lock className="pointer-events-none absolute left-3 size-3.5 text-[#475569]" />
                <input
                  id="reg-password"
                  type={showRegPw ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="glass-input h-10 w-full pr-10 pl-9 text-sm"
                />
                <button
                  type="button"
                  aria-label={showRegPw ? "Hide password" : "Show password"}
                  onClick={() => setShowRegPw((v) => !v)}
                  className="absolute right-2 inline-flex size-8 items-center justify-center rounded-full text-[#475569] hover:bg-white/50 hover:text-[#0F172A]"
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
                    className={`rounded-full border px-2 py-0.5 font-mono ${
                      rule.ok
                        ? "border-[#00685F]/30 bg-[#E6F4F1] text-[#003732]"
                        : "border-white/75 bg-white/35 text-[#64748B]"
                    }`}
                  >
                    {rule.label}
                  </span>
                ))}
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
                  <span>Creating Account...</span>
                </>
              ) : accountKind === "PATIENT" ? (
                <>
                  <span>Create Patient Account</span>
                  <ArrowRight className="size-4" />
                </>
              ) : (
                <>
                  <Stethoscope className="size-4" />
                  <span>
                    Register as{" "}
                    {staffRole.charAt(0) + staffRole.slice(1).toLowerCase()}
                  </span>
                  <ArrowRight className="size-4" />
                </>
              )}
            </button>
          </form>

          {accountKind === "PATIENT" && <SocialButtons />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
