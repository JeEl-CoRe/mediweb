"use client";

import * as React from "react";

interface UseLiveSyncOptions {
    onSync: () => Promise<void> | void;
    intervalMs?: number;
    enabled?: boolean;
}

export interface UseLiveSyncResult {
    isSyncing: boolean;
    lastSyncedAt: Date | null;
    syncNow: () => void;
}

/**
 * Visibility-aware background auto-sync hook.
 * - Polls every `intervalMs` while the browser tab is visible.
 * - Pauses automatically when the tab is hidden to avoid wasted requests.
 * - Triggers an immediate sync when returning to the tab (`visibilitychange` / `focus`).
 * - Prevents overlapping in-flight sync calls.
 */
export function useLiveSync({
    onSync,
    intervalMs = 5000,
    enabled = true,
}: UseLiveSyncOptions): UseLiveSyncResult {
    const [isSyncing, setIsSyncing] = React.useState(false);
    const [lastSyncedAt, setLastSyncedAt] = React.useState<Date | null>(null);

    const onSyncRef = React.useRef(onSync);
    const inFlightRef = React.useRef(false);
    const mountedRef = React.useRef(true);

    React.useEffect(() => {
        onSyncRef.current = onSync;
    }, [onSync]);

    React.useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const runSync = React.useCallback(async (): Promise<void> => {
        if (inFlightRef.current) return;
        inFlightRef.current = true;
        if (mountedRef.current) setIsSyncing(true);

        try {
            await onSyncRef.current();
            if (mountedRef.current) {
                setLastSyncedAt(new Date());
            }
        } catch {
            // Transient background polling errors are ignored silently; next tick retries.
        } finally {
            inFlightRef.current = false;
            if (mountedRef.current) setIsSyncing(false);
        }
    }, []);

    React.useEffect(() => {
        if (!enabled) return;

        const timer = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void runSync();
            }
        }, intervalMs);

        const handleVisible = (): void => {
            if (document.visibilityState === "visible") {
                void runSync();
            }
        };

        const handleFocus = (): void => {
            void runSync();
        };

        document.addEventListener("visibilitychange", handleVisible);
        window.addEventListener("focus", handleFocus);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", handleVisible);
            window.removeEventListener("focus", handleFocus);
        };
    }, [enabled, intervalMs, runSync]);

    const syncNow = React.useCallback((): void => {
        void runSync();
    }, [runSync]);

    return { isSyncing, lastSyncedAt, syncNow };
}
