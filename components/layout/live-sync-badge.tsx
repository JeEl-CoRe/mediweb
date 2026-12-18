"use client";

import { useRouter } from "next/navigation";
import { useLiveSync } from "@/lib/hooks/use-live-sync";

interface LiveSyncBadgeProps {
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  onSyncNow: () => void;
  label?: string;
}

/**
 * Live auto-sync runs silently in the background via `useLiveSync`.
 * Intentionally renders nothing so no sync badge is shown in the frontend UI.
 */
export function LiveSyncBadge(props: LiveSyncBadgeProps): null {
  void props;
  return null;
}

interface AutoRefreshSyncProps {
  intervalMs?: number;
  label?: string;
}

/**
 * Silent background auto-sync helper for Server Component views using Next.js `router.refresh()`.
 */
export function AutoRefreshSync({
  intervalMs = 10000,
}: AutoRefreshSyncProps): null {
  const router = useRouter();
  useLiveSync({
    intervalMs,
    onSync: () => {
      router.refresh();
    },
  });

  return null;
}
