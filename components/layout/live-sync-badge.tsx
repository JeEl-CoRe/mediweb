"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useLiveSync } from "@/lib/hooks/use-live-sync";

interface LiveSyncBadgeProps {
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  onSyncNow: () => void;
  label?: string;
}

export function LiveSyncBadge({
  isSyncing,
  lastSyncedAt,
  onSyncNow,
  label = "Live Auto-Sync",
}: LiveSyncBadgeProps): React.JSX.Element {
  const formattedTime = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  return (
    <button
      type="button"
      onClick={onSyncNow}
      disabled={isSyncing}
      title="Auto-syncing live in background — click to sync now"
      className="inline-flex h-8 items-center gap-2 rounded-xl border border-state-success/30 bg-state-success/10 px-3 text-[11px] font-medium text-state-success transition-colors hover:bg-state-success/15 disabled:opacity-75"
    >
      <span className="relative flex size-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-state-success opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-state-success" />
      </span>
      <span>{label}</span>
      {formattedTime && (
        <span className="hidden font-mono text-[10px] text-state-success/80 sm:inline">
          · {formattedTime}
        </span>
      )}
      <RefreshCw className={`size-3 ${isSyncing ? "animate-spin" : ""}`} />
    </button>
  );
}

interface AutoRefreshSyncProps {
  intervalMs?: number;
  label?: string;
}

/**
 * Drop-in live auto-sync bar for Server Component views using Next.js `router.refresh()`.
 */
export function AutoRefreshSync({
  intervalMs = 10000,
  label = "Live Auto-Sync",
}: AutoRefreshSyncProps): React.JSX.Element {
  const router = useRouter();
  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    intervalMs,
    onSync: () => {
      router.refresh();
    },
  });

  return (
    <div className="flex justify-end">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
        label={label}
      />
    </div>
  );
}
