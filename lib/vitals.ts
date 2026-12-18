export interface PatientVitalsSnapshot {
  bp: string | null;
  pulse: number | null;
  weightKg: number | null;
  sugar: number | null;
}

export interface AppointmentVitalsInfo extends PatientVitalsSnapshot {
  recordedAt: string | null;
  recordedForThisVisit: boolean;
}

export function toNumericWeight(
  value: { toString(): string } | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value.toString());
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatWeightDisplay(weightKg: number | null | undefined): string {
  if (weightKg === null || weightKg === undefined) return "—";
  const rounded = Math.round(weightKg * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} kg` : `${rounded.toFixed(1)} kg`;
}

export function hasAnyVitals(
  vitals: PatientVitalsSnapshot | null | undefined
): boolean {
  if (!vitals) return false;
  return (
    Boolean(vitals.bp) ||
    vitals.pulse !== null ||
    vitals.weightKg !== null ||
    vitals.sugar !== null
  );
}
