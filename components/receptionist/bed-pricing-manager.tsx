"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BedDouble,
  Building2,
  Check,
  CheckCircle2,
  HeartPulse,
  IndianRupee,
  Loader2,
  Minus,
  Plus,
  Save,
  Siren,
  Sparkles,
  Users,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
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
  void hospitalName;
  const router = useRouter();
  const [categories, setCategories] =
    React.useState<ReceptionistBedCategoryItem[]>(initialCategories);
  const [selectedCategory, setSelectedCategory] = React.useState<
    "ALL" | BedCategoryType
  >("ALL");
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

  function getBedTabIcon(type: "ALL" | BedCategoryType) {
    if (type === "ALL") return Sparkles;
    if (type === "GENERAL") return Users;
    if (type === "SEMI_PRIVATE") return BedDouble;
    if (type === "PRIVATE") return Building2;
    if (type === "ICU") return HeartPulse;
    return Siren;
  }

  function getBedTabShortLabel(cat: ReceptionistBedCategoryItem): string {
    if (cat.type === "GENERAL") return "General";
    if (cat.type === "SEMI_PRIVATE") return "Semi-Private";
    if (cat.type === "PRIVATE") return "Private";
    if (cat.type === "ICU") return "ICU";
    return "Emergency";
  }

  const visibleCategories =
    selectedCategory === "ALL"
      ? categories
      : categories.filter((c) => c.type === selectedCategory);

  return (
    <section className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-[#E11D48]/35 bg-[#FFE4E6]/85 px-4 py-3 text-xs font-bold text-[#881337]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#E11D48]" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#00685F]/35 bg-[#E6F4F1]/85 px-4 py-3 text-xs font-bold text-[#003732]">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#00685F]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Hospital-Wide Bed Counter Summary Strip with Clean Bottom Divider Line */}
      <div className="border-b border-slate-300/50 pb-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="glass-panel p-5">
            <p className="border-b border-slate-200/70 pb-2 text-xs font-bold tracking-wide text-[#475569] uppercase">
              Total Capacity
            </p>
            <p className="mt-2.5 font-sans text-3xl leading-none font-extrabold tracking-tight tabular-nums text-[#0F172A]">
              {totalCapacity}
            </p>
          </div>
          <div className="glass-panel p-5">
            <p className="border-b border-slate-200/70 pb-2 text-xs font-bold tracking-wide text-[#475569] uppercase">
              Available Now
            </p>
            <p className="mt-2.5 font-sans text-3xl leading-none font-extrabold tracking-tight tabular-nums text-[#00685F]">
              {totalAvailable}
            </p>
          </div>
          <div className="glass-panel p-5">
            <p className="border-b border-slate-200/70 pb-2 text-xs font-bold tracking-wide text-[#475569] uppercase">
              Occupied Beds
            </p>
            <p className="mt-2.5 font-sans text-3xl leading-none font-extrabold tracking-tight tabular-nums text-[#B45309]">
              {totalOccupied}
            </p>
          </div>
          <div className="glass-panel p-5">
            <p className="border-b border-slate-200/70 pb-2 text-xs font-bold tracking-wide text-[#475569] uppercase">
              Maintenance
            </p>
            <p className="mt-2.5 font-sans text-3xl leading-none font-extrabold tracking-tight tabular-nums text-[#475569]">
              {totalMaintenance}
            </p>
          </div>
        </div>
      </div>

      {/* Horizontal Outline-Icon Category Filter Strip with Bottom Divider Line */}
      <div className="border-b border-slate-300/50">
        <div
          role="tablist"
          aria-label="Bed categories"
          className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-9"
        >
          {(
            [
              {
                id: "ALL" as const,
                label: "All Beds",
                count: totalAvailable,
              },
              ...categories.map((cat) => ({
                id: cat.type,
                label: getBedTabShortLabel(cat),
                count: cat.availableCount,
              })),
            ]
          ).map((item) => {
            const Icon = getBedTabIcon(item.id);
            const isActive = selectedCategory === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedCategory(item.id)}
                className={`group relative flex shrink-0 cursor-pointer flex-col items-center gap-1.5 px-1 pt-1 pb-3 transition-colors focus-visible:outline-none ${
                  isActive
                    ? "text-[#0F172A]"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                <Icon
                  strokeWidth={isActive ? 2.1 : 1.6}
                  className={`size-6 transition-transform duration-150 group-hover:-translate-y-0.5 ${
                    isActive
                      ? "text-[#00685F]"
                      : "text-[#334155] group-hover:text-[#00685F]"
                  }`}
                />
                <span className="flex items-center gap-1 text-xs whitespace-nowrap">
                  <span
                    className={
                      isActive
                        ? "font-extrabold text-[#0F172A]"
                        : "font-medium text-[#475569]"
                    }
                  >
                    {item.label}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      isActive
                        ? "bg-[#00685F]/15 text-[#003732]"
                        : "bg-white/65 text-[#64748B]"
                    }`}
                  >
                    {item.count}
                  </span>
                </span>
                {isActive && (
                  <span className="absolute right-0 bottom-0 left-0 h-[3px] rounded-full bg-[#00685F]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bed Category Counters & Tariffs */}
      <div className="space-y-4">
        {visibleCategories.map((cat) => {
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
                className="glass-card space-y-4 p-5 lg:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-sans text-lg font-extrabold tracking-tight text-[#0F172A]">
                        {cat.label}
                      </h3>
                      <span className="rounded-full bg-[#E6F4F1] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#003732]">
                        {cat.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[#475569]">
                      {meta.description}
                    </p>
                  </div>

                  <span
                    className={`rounded-full border px-3.5 py-1 font-mono text-xs font-bold ${
                      hasInvalidCount
                        ? "border-[#E11D48]/35 bg-[#FFE4E6]/85 text-[#881337]"
                        : draftAvailable > 0
                          ? "border-[#00685F]/35 bg-[#E6F4F1]/85 text-[#003732]"
                          : draftTotal === 0
                            ? "border-white/80 bg-white/50 text-[#475569]"
                            : "border-[#B45309]/35 bg-amber-50/85 text-[#92400E]"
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
                      className="mb-1 block text-xs font-bold text-[#475569]"
                    >
                      Total Beds
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease total ${cat.label} beds`}
                        onClick={() => stepCounter(cat.type, "totalCount", -1)}
                        className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <input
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
                        className="glass-input h-10 w-full px-2 text-center font-mono text-xs"
                      />
                      <button
                        type="button"
                        aria-label={`Increase total ${cat.label} beds`}
                        onClick={() => stepCounter(cat.type, "totalCount", 1)}
                        className="glass-btn-secondary size-10 shrink-0 rounded-xl p-0"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Occupied Counter */}
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`occ-${cat.type}`}
                      className="mb-1 block text-xs font-bold text-[#475569]"
                    >
                      Occupied
                    </label>
                    <input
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
                      className="glass-input h-10 w-full px-3 font-mono text-xs text-[#B45309]"
                    />
                  </div>

                  {/* Maintenance Counter */}
                  <div className="lg:col-span-2">
                    <label
                      htmlFor={`mnt-${cat.type}`}
                      className="mb-1 block text-xs font-bold text-[#475569]"
                    >
                      Maintenance
                    </label>
                    <input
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
                      className="glass-input h-10 w-full px-3 font-mono text-xs"
                    />
                  </div>

                  {/* Price per Day */}
                  <div className="lg:col-span-3">
                    <label
                      htmlFor={`price-${cat.type}`}
                      className="mb-1 block text-xs font-bold text-[#475569]"
                    >
                      Price per Day (₹)
                    </label>
                    <div className="relative flex items-center">
                      <IndianRupee className="pointer-events-none absolute left-3 z-10 size-3.5 text-[#00685F]" />
                      <input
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
                        className="glass-input h-10 w-full pr-3 pl-8 font-mono text-xs"
                      />
                    </div>
                  </div>

                  {/* Save Action */}
                  <div className="flex items-end lg:col-span-2">
                    <button
                      type="button"
                      disabled={isSaving || !isDirty || hasInvalidCount}
                      onClick={() => handleSaveCategory(cat)}
                      className="glass-btn-primary h-10 w-full px-4 text-xs"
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
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
}
