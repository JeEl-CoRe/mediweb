"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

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
    <Button
      type="button"
      variant="outline"
      disabled={loading}
      onClick={handleLogout}
      className="h-9 rounded-xl border-surface-border bg-elevated px-3.5 text-xs font-medium text-copy-primary hover:border-state-error/50 hover:bg-state-error/10 hover:text-state-error"
    >
      {loading ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <LogOut className="size-3.5" />
      )}
      Sign Out
    </Button>
  );
}
