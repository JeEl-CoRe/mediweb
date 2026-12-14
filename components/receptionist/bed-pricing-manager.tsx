"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Check,
  CheckCircle2,
  IndianRupee,
  Loader2,
  Minus,
  Plus,
  Save,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BED_CATEGORY_MAP, type BedCategoryType } from "@/lib/beds";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { ReceptionistBedCategoryItem } from "@/lib/services/receptionist-beds";

interface BedPricingManagerProps {
  hospitalName: string;
  initialCategories: ReceptionistBedCategoryItem[];
}

interface CategoryDraft {
  ward: string;
  totalCount: string;
  occupiedCount: string;
  maintenanceCount: string;
  pricePerDay: string;
}

function buildDrafts(
  categories: ReceptionistBedCategoryItem[]
): Record<BedCategoryType, CategoryDraft> {
  return Object.fromEntries(
    categories.map((c) => [
      c.type,
      {
        ward: c.ward,
        totalCount: String(c.totalCount),
        occupiedCount: String(c.occupiedCount),
        maintenanceCount: String(c.maintenanceCount),
        pricePerDay: String(c.pricePerDay),
      },
    ])
  ) as Record<BedCategoryType, CategoryDraft>;
}

export function BedPricingManager({
  hospitalName,
  initialCategories,
}: BedPricingManagerProps): React.JSX.Element {
  const router = useRouter();
  const [categories, setCategories] =
    React.useState<ReceptionistBedCategoryItem[]>(initialCategories);
  const [drafts, setDrafts] = React.useState<
    Record<BedCategoryType, CategoryDraft>
  >(() => buildDrafts(initialCategories));

  const [savingType, setSavingType] = React.useState<BedCategoryType | null>(
    null
  );
  const [savedType, setSavedType] = React.useState<BedCategoryType | null>(
    null
  );
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const categoriesRef = React.useRef(categories);
  React.useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const syncCategories = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/receptionist/beds", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      categories?: ReceptionistBedCategoryItem[];
    };
    if (!data.categories) return;

    const prevMap = new Map(categoriesRef.current.map((c) => [c.type, c]));
    const nextList = data.categories;

    setCategories(nextList);
    setDrafts((prevDrafts) => {
      const updated = { ...prevDrafts };
      for (const item of nextList) {
        const oldCat = prevMap.get(item.type);
        const curDraft = prevDrafts[item.type];
        const isEditing =
          oldCat &&
          curDraft &&
          (curDraft.ward !== oldCat.ward ||
            curDraft.totalCount !== String(oldCat.totalCount) ||
            curDraft.occupiedCount !== String(oldCat.occupiedCount) ||
            curDraft.maintenanceCount !== String(oldCat.maintenanceCount) ||
            curDraft.pricePerDay !== String(oldCat.pricePerDay));

        // Only update drafts for categories the receptionist is NOT currently editing
        if (!isEditing) {
          updated[item.type] = {
            ward: item.ward,
            totalCount: String(item.totalCount),
            occupiedCount: String(item.occupiedCount),
            maintenanceCount: String(item.maintenanceCount),
            pricePerDay: String(item.pricePerDay),
          };
        }
      }
      return updated;
    });
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncCategories,
    intervalMs: 5000,
  });

  const totalCapacity = categories.reduce((sum, c) => sum + c.totalCount, 0);
  const totalAvailable = categories.reduce(
    (sum, c) => sum + c.availableCount,
    0
  );
  const totalOccupied = categories.reduce((sum, c) => sum + c.occupiedCount, 0);
  const totalMaintenance = categories.reduce(
    (sum, c) => sum + c.maintenanceCount,
    0
  );

  function updateDraftField(
    type: BedCategoryType,
    field: keyof CategoryDraft,
    value: string
  ): void {
    setDrafts((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [field]: value,
      },
    }));
  }

  function stepCounter(
    type: BedCategoryType,
    field: "totalCount" | "occupiedCount" | "maintenanceCount",
    delta: number
  ): void {
    setDrafts((prev) => {
      const current = Number(prev[type][field]) || 0;
      const next = Math.max(0, Math.min(5000, current + delta));
      return {
        ...prev,
        [type]: {
          ...prev[type],
          [field]: String(next),
        },
      };
    });
  }

  async function handleSaveCategory(
    category: ReceptionistBedCategoryItem
  ): Promise<void> {
    setError(null);
    setSuccessMsg(null);
    setSavingType(category.type);

    const draft = drafts[category.type];
    const totalCount = Number(draft.totalCount);
    const occupiedCount = Number(draft.occupiedCount);
    const maintenanceCount = Number(draft.maintenanceCount);
    const pricePerDay = Number(draft.pricePerDay);

    if (
      !Number.isInteger(totalCount) ||
      !Number.isInteger(occupiedCount) ||
      !Number.isInteger(maintenanceCount) ||
      !Number.isInteger(pricePerDay) ||
      totalCount < 0 ||
      occupiedCount < 0 ||
      maintenanceCount < 0 ||
      pricePerDay < 0
    ) {
      setError("Enter valid whole numbers (0 or more) for counts and pricing.");
      setSavingType(null);
      return;
    }

    if (occupiedCount + maintenanceCount > totalCount) {
      setError(
        `${category.label}: Occupied (${occupiedCount}) + Maintenance (${maintenanceCount}) cannot exceed Total (${totalCount}).`
      );
      setSavingType(null);
      return;
    }

    try {
      const res = await fetch("/api/receptionist/beds", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: category.type,
          ward: draft.ward,
          totalCount,
          occupiedCount,
          maintenanceCount,
          pricePerDay,
        }),
      });
      const data = (await res.json()) as {
        category?: ReceptionistBedCategoryItem;
        error?: string;
      };

      if (!res.ok || !data.category) {
        setError(data.error ?? "Unable to save bed category.");
        return;
      }

      const saved = data.category;
      setCategories((prev) =>
        prev.map((item) => (item.type === saved.type ? saved : item))
      );
      setDrafts((prev) => ({
        ...prev,
        [saved.type]: {
          ward: saved.ward,
          totalCount: String(saved.totalCount),
          occupiedCount: String(saved.occupiedCount),
          maintenanceCount: String(saved.maintenanceCount),
          pricePerDay: String(saved.pricePerDay),
        },
      }));
      setSavedType(saved.type);
      setSuccessMsg(
        `${saved.label} saved: ${saved.availableCount}/${saved.totalCount} available at ₹${saved.pricePerDay}/day — now live in the Patient portal.`
      );
      setTimeout(
        () => setSavedType((cur) => (cur === saved.type ? null : cur)),
        2000
      );
      router.refresh();
    } catch {
      setError("Network error while saving bed category.");
    } finally {
      setSavingType(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-state-error/40 bg-state-error/10 px-4 py-3 text-xs text-state-error"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-state-success/40 bg-state-success/10 px-4 py-3 text-xs text-state-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Hospital-Wide Bed Counter Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Total Bed Capacity</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-copy-primary">
            {totalCapacity}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Available Now</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-state-success">
            {totalAvailable}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Occupied Beds</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-state-warning">
            {totalOccupied}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Under Maintenance</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-copy-secondary">
            {totalMaintenance}
          </p>
        </div>
      </div>

      {/* 5 Bed Category Counters & Tariffs */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
                <BedDouble className="size-4 text-brand" />
                {hospitalName} — 5 Bed Categories &amp; Live Counters
              </CardTitle>
              <CardDescription className="mt-1 text-xs text-copy-muted">
                Set how many beds you have in each category and the per-day
                price. Accepting a patient bed booking automatically reduces
                Available beds by 1 (and discharging/cancelling restores it).
                Set Total to 0 if a category is not offered.
              </CardDescription>
            </div>
            <LiveSyncBadge
              isSyncing={isSyncing}
              lastSyncedAt={lastSyncedAt}
              onSyncNow={syncNow}
            />
          </div>
        </CardHeader>

        <CardContent className="space-y-3.5 px-6">
          {categories.map((cat) => {
            const meta = BED_CATEGORY_MAP[cat.type];
            const draft = drafts[cat.type];
            const draftTotal = Number(draft.totalCount) || 0;
            const draftOccupied = Number(draft.occupiedCount) || 0;
            const draftMaintenance = Number(draft.maintenanceCount) || 0;
            const draftAvailable = draftTotal - draftOccupied - draftMaintenance;
            const hasInvalidCount = draftAvailable < 0;

            const isDirty =
              draft.ward !== cat.ward ||
              draft.totalCount !== String(cat.totalCount) ||
              draft.occupiedCount !== String(cat.occupiedCount) ||
              draft.maintenanceCount !== String(cat.maintenanceCount) ||
              draft.pricePerDay !== String(cat.pricePerDay);

            const isSaving = savingType === cat.type;
            const isJustSaved = savedType === cat.type;

            return (
              <div
                key={cat.type}
                className="space-y-3 rounded-2xl border border-surface-border bg-elevated/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-copy-primary">
                        {cat.label}
                      </h3>
                      <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                        {cat.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-copy-muted">
                      {meta.description}
                    </p>
                  </div>

                  <span
                    className={`rounded-xl border px-3 py-1 font-mono text-xs font-semibold ${
                      hasInvalidCount
                        ? "border-state-error/40 bg-state-error/10 text-state-error"
                        : draftAvailable > 0
                          ? "border-state-success/30 bg-state-success/10 text-state-success"
                          : draftTotal === 0
                            ? "border-surface-border bg-surface text-copy-muted"
                            : "border-state-warning/40 bg-state-warning/10 text-state-warning"
                    }`}
                  >
                    {hasInvalidCount
                      ? "Invalid Count"
                      : draftTotal === 0
                        ? "Not Offered (0)"
                        : `${draftAvailable} / ${draftTotal} Available`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
                  {/* Total Beds Counter */}
                  <div className="lg:col-span-3">
                    <label
                      htmlFor={`total-${cat.type}`}
                      className="mb-1 block text-[11px] font-medium text-copy-secondary"
                    >
                      Total Beds
                    </label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Decrease total ${cat.label} beds`}
                        onClick={() => stepCounter(cat.type, "totalCount", -1)}
                        className="h-9 w-9 shrink-0 rounded-xl border-surface-border bg-surface text-copy-secondary"
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <Input
                        id={`total-${cat.type}`}
                        type="number"
                        min={0}
                        max={5000}
                        step={1}
                        value={draft.totalCount}
                        onChange={(e) =>
                          updateDraftField(
                            cat.type,
                            "totalCount",
                            e.target.value
                          )
                        }
                        className="h-9 rounded-xl border-surface-border bg-surface text-center font-mono text-xs text-copy-primary"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Increase total ${cat.label} beds`}
                        onClick={() => stepCounter(cat.type, "totalCount", 1)}
                        className="h-9 w-9 shrink-0 rounded-xl border-surface-border bg-surface text-copy-secondary"
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Occupied Counter */}
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`occ-${cat.type}`}
                      className="mb-1 block text-[11px] font-medium text-copy-secondary"
                    >
                      Occupied
                    </label>
                    <Input
                      id={`occ-${cat.type}`}
                      type="number"
                      min={0}
                      max={5000}
                      step={1}
                      value={draft.occupiedCount}
                      onChange={(e) =>
                        updateDraftField(
                          cat.type,
                          "occupiedCount",
                          e.target.value
                        )
                      }
                      className="h-9 rounded-xl border-surface-border bg-surface font-mono text-xs text-state-warning"
                    />
                  </div>

                  {/* Maintenance Counter */}
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`mnt-${cat.type}`}
                      className="mb-1 block text-[11px] font-medium text-copy-secondary"
                    >
                      Maintenance
                    </label>
                    <Input
                      id={`mnt-${cat.type}`}
                      type="number"
                      min={0}
                      max={5000}
                      step={1}
                      value={draft.maintenanceCount}
                      onChange={(e) =>
                        updateDraftField(
                          cat.type,
                          "maintenanceCount",
                          e.target.value
                        )
                      }
                      className="h-9 rounded-xl border-surface-border bg-surface font-mono text-xs text-copy-secondary"
                    />
                  </div>

                  {/* Price per Day */}
                  <div className="lg:col-span-3">
                    <label
                      htmlFor={`price-${cat.type}`}
                      className="mb-1 block text-[11px] font-medium text-copy-secondary"
                    >
                      Price per Day (₹)
                    </label>
                    <div className="relative">
                      <IndianRupee className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-brand" />
                      <Input
                        id={`price-${cat.type}`}
                        type="number"
                        min={0}
                        max={500000}
                        step={1}
                        value={draft.pricePerDay}
                        onChange={(e) =>
                          updateDraftField(
                            cat.type,
                            "pricePerDay",
                            e.target.value
                          )
                        }
                        className="h-9 rounded-xl border-surface-border bg-surface pl-8 font-mono text-xs text-copy-primary"
                      />
                    </div>
                  </div>

                  {/* Save Action */}
                  <div className="flex items-end lg:col-span-2">
                    <Button
                      type="button"
                      disabled={isSaving || !isDirty || hasInvalidCount}
                      onClick={() => handleSaveCategory(cat)}
                      className="h-9 w-full rounded-xl bg-brand px-3.5 text-xs font-semibold text-primary-foreground hover:bg-brand/90 disabled:opacity-45"
                    >
                      {isSaving ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : isJustSaved ? (
                        <>
                          <Check className="size-3.5" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Save className="size-3.5" />
                          Save
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
