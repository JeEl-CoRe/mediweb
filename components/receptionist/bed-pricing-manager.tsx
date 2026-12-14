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
  Plus,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ReceptionistBedItem } from "@/lib/services/receptionist-beds";

interface BedPricingManagerProps {
  hospitalName: string;
  initialBeds: ReceptionistBedItem[];
}

type BedTypeOption = ReceptionistBedItem["type"];
type BedStatusOption = ReceptionistBedItem["status"];

const BED_TYPE_LABELS: Record<BedTypeOption, string> = {
  GENERAL: "General",
  SEMI_PRIVATE: "Semi-Private",
  PRIVATE: "Private",
  ICU: "ICU",
  EMERGENCY: "Emergency",
};

export function BedPricingManager({
  hospitalName,
  initialBeds,
}: BedPricingManagerProps): React.JSX.Element {
  const router = useRouter();
  const [beds, setBeds] = React.useState<ReceptionistBedItem[]>(initialBeds);
  const [draftPrices, setDraftPrices] = React.useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        initialBeds.map((b) => [b.id, String(b.pricePerDay)])
      )
  );
  const [draftStatuses, setDraftStatuses] = React.useState<
    Record<string, BedStatusOption>
  >(() => Object.fromEntries(initialBeds.map((b) => [b.id, b.status])));

  const [savingId, setSavingId] = React.useState<string | null>(null);
  const [savedId, setSavedId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  // Add new bed form
  const [newBedNumber, setNewBedNumber] = React.useState("");
  const [newWard, setNewWard] = React.useState("");
  const [newType, setNewType] = React.useState<BedTypeOption>("GENERAL");
  const [newPrice, setNewPrice] = React.useState("2000");
  const [addingBed, setAddingBed] = React.useState(false);

  const availableCount = beds.filter((b) => b.status === "AVAILABLE").length;
  const occupiedCount = beds.filter((b) => b.status === "OCCUPIED").length;
  const maintenanceCount = beds.filter((b) => b.status === "MAINTENANCE").length;

  async function handleSaveBed(bed: ReceptionistBedItem): Promise<void> {
    setError(null);
    setSuccessMsg(null);
    setSavingId(bed.id);

    const parsedPrice = Number(draftPrices[bed.id]);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
      setError("Enter a valid whole number price (₹0 or more).");
      setSavingId(null);
      return;
    }

    try {
      const res = await fetch(`/api/receptionist/beds/${bed.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pricePerDay: parsedPrice,
          status: draftStatuses[bed.id] ?? bed.status,
        }),
      });
      const data = (await res.json()) as {
        bed?: ReceptionistBedItem;
        error?: string;
      };

      if (!res.ok || !data.bed) {
        setError(data.error ?? "Unable to update bed details.");
        return;
      }

      setBeds((prev) =>
        prev.map((item) => (item.id === bed.id ? data.bed! : item))
      );
      setSavedId(bed.id);
      setSuccessMsg(
        `Bed ${data.bed.bedNumber} updated to ₹${data.bed.pricePerDay}/day (${data.bed.status}) — now live in the Patient portal.`
      );
      setTimeout(() => setSavedId((cur) => (cur === bed.id ? null : cur)), 2000);
      router.refresh();
    } catch {
      setError("Network error while saving bed pricing.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleAddBed(
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setAddingBed(true);

    try {
      const res = await fetch("/api/receptionist/beds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bedNumber: newBedNumber,
          ward: newWard,
          type: newType,
          pricePerDay: Number(newPrice),
        }),
      });
      const data = (await res.json()) as {
        bed?: ReceptionistBedItem;
        error?: string;
      };

      if (!res.ok || !data.bed) {
        setError(data.error ?? "Unable to add new bed.");
        return;
      }

      const created = data.bed;
      setBeds((prev) => [...prev, created]);
      setDraftPrices((prev) => ({
        ...prev,
        [created.id]: String(created.pricePerDay),
      }));
      setDraftStatuses((prev) => ({ ...prev, [created.id]: created.status }));
      setNewBedNumber("");
      setNewWard("");
      setNewPrice("2000");
      setSuccessMsg(
        `Added bed ${created.bedNumber} at ₹${created.pricePerDay}/day — now visible to Patients.`
      );
      router.refresh();
    } catch {
      setError("Network error while adding bed.");
    } finally {
      setAddingBed(false);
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

      {/* Availability Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Available Beds</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-state-success">
            {availableCount}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Occupied Beds</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-state-warning">
            {occupiedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-surface px-5 py-4">
          <p className="text-xs text-copy-muted">Maintenance</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-copy-secondary">
            {maintenanceCount}
          </p>
        </div>
      </div>

      {/* Existing Beds Pricing & Availability Table */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <BedDouble className="size-4 text-brand" />
            {hospitalName} — Bed Pricing &amp; Availability ({beds.length} beds)
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Manage per-day bed tariffs and live availability for your hospital.
            Every change reflects immediately in the Patient portal&apos;s 30 km
            discovery cards, hospital bed catalog, and booking modal.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 px-6">
          {beds.length === 0 ? (
            <p className="rounded-xl border border-surface-border bg-elevated p-4 text-xs text-copy-muted">
              No beds configured yet. Add your first bed below.
            </p>
          ) : (
            beds.map((bed) => {
              const currentDraft = draftPrices[bed.id] ?? String(bed.pricePerDay);
              const currentStatus = draftStatuses[bed.id] ?? bed.status;
              const isDirty =
                currentDraft !== String(bed.pricePerDay) ||
                currentStatus !== bed.status;
              const isSaving = savingId === bed.id;
              const isJustSaved = savedId === bed.id;

              return (
                <div
                  key={bed.id}
                  className="grid grid-cols-1 items-center gap-3 rounded-xl border border-surface-border bg-elevated/70 p-3.5 md:grid-cols-12"
                >
                  <div className="md:col-span-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-copy-primary">
                        {bed.bedNumber}
                      </span>
                      <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] text-brand">
                        {BED_TYPE_LABELS[bed.type]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-copy-muted">
                      {bed.ward ?? "General Wing"}
                    </p>
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1 block text-[10px] text-copy-muted">
                      Availability Status
                    </label>
                    <select
                      aria-label={`Status for ${bed.bedNumber}`}
                      value={currentStatus}
                      onChange={(e) =>
                        setDraftStatuses((prev) => ({
                          ...prev,
                          [bed.id]: e.target.value as BedStatusOption,
                        }))
                      }
                      className="h-9 w-full rounded-xl border border-surface-border bg-surface px-2.5 font-mono text-xs text-copy-primary outline-none focus:border-brand"
                    >
                      <option value="AVAILABLE">AVAILABLE</option>
                      <option value="OCCUPIED">OCCUPIED</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor={`price-${bed.id}`}
                      className="mb-1 block text-[10px] text-copy-muted"
                    >
                      Price per Day (₹)
                    </label>
                    <div className="relative">
                      <IndianRupee className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-brand" />
                      <Input
                        id={`price-${bed.id}`}
                        type="number"
                        min={0}
                        step={1}
                        value={currentDraft}
                        onChange={(e) =>
                          setDraftPrices((prev) => ({
                            ...prev,
                            [bed.id]: e.target.value,
                          }))
                        }
                        className="h-9 rounded-xl border-surface-border bg-surface pl-8 font-mono text-xs text-copy-primary"
                      />
                    </div>
                  </div>

                  <div className="flex items-end md:col-span-2 md:justify-end">
                    <Button
                      type="button"
                      disabled={isSaving || !isDirty}
                      onClick={() => handleSaveBed(bed)}
                      className="h-9 w-full rounded-xl bg-brand px-3.5 text-xs font-semibold text-primary-foreground hover:bg-brand/90 disabled:opacity-45 md:w-auto"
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
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Add New Bed Card */}
      <Card className="rounded-2xl border border-surface-border bg-surface py-6 ring-0">
        <CardHeader className="px-6 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <Plus className="size-4 text-brand" />
            Add New Bed with Price
          </CardTitle>
          <CardDescription className="text-xs text-copy-muted">
            Add another inpatient bed to {hospitalName}; it becomes bookable in
            the Patient portal immediately.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6">
          <form
            onSubmit={handleAddBed}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12"
          >
            <Input
              required
              placeholder="Bed # (e.g. ICU-402)"
              value={newBedNumber}
              onChange={(e) => setNewBedNumber(e.target.value.toUpperCase())}
              className="h-9 rounded-xl border-surface-border bg-elevated font-mono text-xs uppercase text-copy-primary sm:col-span-3"
            />
            <Input
              placeholder="Ward name"
              value={newWard}
              onChange={(e) => setNewWard(e.target.value)}
              className="h-9 rounded-xl border-surface-border bg-elevated text-xs text-copy-primary sm:col-span-3"
            />
            <select
              aria-label="New bed type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as BedTypeOption)}
              className="h-9 rounded-xl border border-surface-border bg-elevated px-2.5 text-xs text-copy-primary outline-none focus:border-brand sm:col-span-2"
            >
              {(Object.keys(BED_TYPE_LABELS) as BedTypeOption[]).map((key) => (
                <option key={key} value={key}>
                  {BED_TYPE_LABELS[key]}
                </option>
              ))}
            </select>
            <Input
              required
              type="number"
              min={0}
              step={1}
              placeholder="₹/day"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="h-9 rounded-xl border-surface-border bg-elevated font-mono text-xs text-copy-primary sm:col-span-2"
            />
            <Button
              type="submit"
              disabled={addingBed}
              className="h-9 rounded-xl bg-brand px-4 text-xs font-semibold text-primary-foreground hover:bg-brand/90 sm:col-span-2"
            >
              {addingBed ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <>
                  <Plus className="size-3.5" />
                  Add Bed
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
