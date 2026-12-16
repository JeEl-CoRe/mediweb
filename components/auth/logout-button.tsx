"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";

export function LogoutButton(): React.JSX.Element {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleLogout(): Promise<void> {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={handleLogout}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/85 bg-white/40 px-4 py-2 text-xs font-bold text-[#0F172A] shadow-sm shadow-[#00685F]/5 backdrop-blur-xl transition-all duration-150 hover:border-[#E11D48]/35 hover:bg-[#FFE4E6]/75 hover:text-[#881337] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00685F] disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <LogOut className="size-3.5" />
      )}
      <span>Sign Out</span>
    </button>
  );
}
