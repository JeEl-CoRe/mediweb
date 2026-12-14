export const BED_CATEGORY_TYPES = [
  "GENERAL",
  "SEMI_PRIVATE",
  "PRIVATE",
  "ICU",
  "EMERGENCY",
] as const;

export type BedCategoryType = (typeof BED_CATEGORY_TYPES)[number];

export interface BedCategoryMeta {
  type: BedCategoryType;
  label: string;
  shortLabel: string;
  defaultWard: string;
  defaultPricePerDay: number;
  description: string;
}

export const BED_CATEGORIES: readonly BedCategoryMeta[] = [
  {
    type: "GENERAL",
    label: "General Ward",
    shortLabel: "General",
    defaultWard: "General Ward",
    defaultPricePerDay: 1500,
    description: "Standard shared inpatient ward beds for routine admissions.",
  },
  {
    type: "SEMI_PRIVATE",
    label: "Semi-Private Room",
    shortLabel: "Semi-Private",
    defaultWard: "Semi-Private Wing",
    defaultPricePerDay: 3200,
    description: "Twin-sharing rooms with enhanced comfort and attendant space.",
  },
  {
    type: "PRIVATE",
    label: "Private Room",
    shortLabel: "Private",
    defaultWard: "Private Suites",
    defaultPricePerDay: 5500,
    description: "Single-occupancy private rooms with dedicated amenities.",
  },
  {
    type: "ICU",
    label: "ICU",
    shortLabel: "ICU",
    defaultWard: "Intensive Care Unit",
    defaultPricePerDay: 9500,
    description: "Critical care beds with continuous monitoring & life support.",
  },
  {
    type: "EMERGENCY",
    label: "Emergency Bed",
    shortLabel: "Emergency",
    defaultWard: "Emergency Bay",
    defaultPricePerDay: 4500,
    description: "24/7 acute stabilization and trauma observation beds.",
  },
] as const;

export const BED_CATEGORY_MAP: Record<BedCategoryType, BedCategoryMeta> = {
  GENERAL: BED_CATEGORIES[0],
  SEMI_PRIVATE: BED_CATEGORIES[1],
  PRIVATE: BED_CATEGORIES[2],
  ICU: BED_CATEGORIES[3],
  EMERGENCY: BED_CATEGORIES[4],
};

export function getBedCategoryLabel(type: string): string {
  if (type in BED_CATEGORY_MAP) {
    return BED_CATEGORY_MAP[type as BedCategoryType].label;
  }
  return type.replace("_", " ");
}

export function computeAvailableBedCount(counts: {
  totalCount: number;
  occupiedCount: number;
  maintenanceCount: number;
}): number {
  return Math.max(
    0,
    counts.totalCount - counts.occupiedCount - counts.maintenanceCount
  );
}

export function deriveBedCategoryStatus(counts: {
  totalCount: number;
  occupiedCount: number;
  maintenanceCount: number;
}): "AVAILABLE" | "OCCUPIED" | "MAINTENANCE" {
  const available = computeAvailableBedCount(counts);
  if (available > 0) return "AVAILABLE";
  if (counts.totalCount > 0 && counts.maintenanceCount > 0 && counts.occupiedCount === 0) {
    return "MAINTENANCE";
  }
  return "OCCUPIED";
}
