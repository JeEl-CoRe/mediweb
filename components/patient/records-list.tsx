"use client";

import * as React from "react";
import {
  Building2,
  Calendar,
  ExternalLink,
  FileText,
  MapPin,
  Search,
  Stethoscope,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import type { PatientMedicalReportItem } from "@/lib/services/patient-records";

interface RecordsListProps {
  initialReports: PatientMedicalReportItem[];
}

export function RecordsList({
  initialReports,
}: RecordsListProps): React.JSX.Element {
  const [reports, setReports] =
    React.useState<PatientMedicalReportItem[]>(initialReports);
  const [selectedType, setSelectedType] = React.useState<string>("ALL");
  const [query, setQuery] = React.useState("");

  const syncReports = React.useCallback(async (): Promise<void> => {
    const res = await fetch("/api/patient/records", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      reports?: PatientMedicalReportItem[];
    };
    if (data.reports) setReports(data.reports);
  }, []);

  const { isSyncing, lastSyncedAt, syncNow } = useLiveSync({
    onSync: syncReports,
    intervalMs: 8000,
  });

  const reportTypes = React.useMemo(() => {
    const unique = Array.from(new Set(reports.map((r) => r.reportType)));
    return ["ALL", ...unique];
  }, [reports]);

  const visible = reports.filter((r) => {
    if (selectedType !== "ALL" && r.reportType !== selectedType) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      r.title,
      r.reportType,
      r.summary ?? "",
      r.hospital.name,
      r.hospital.area,
      r.doctorName,
      r.doctorSpecialization ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-copy-primary">
            <FileText className="size-4 text-brand" />
            Doctor Medical Reports ({reports.length})
          </h2>
          <p className="text-xs text-copy-muted">
            Clinical reports, consultation evaluations, and care summaries
            written directly by your doctors — private to your account.
          </p>
        </div>

        <LiveSyncBadge
          isSyncing={isSyncing}
          lastSyncedAt={lastSyncedAt}
          onSyncNow={syncNow}
        />
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {reportTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedType === type
                  ? "border-brand bg-accent-dim text-brand"
                  : "border-surface-border bg-surface text-copy-muted hover:text-copy-primary"
              }`}
            >
              {type === "ALL" ? `All (${reports.length})` : type}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-copy-muted" />
          <Input
            placeholder="Search by doctor, title, hospital, or notes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-9 rounded-xl border-surface-border bg-surface pl-8 text-xs text-copy-primary placeholder:text-copy-faint"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="rounded-2xl border border-surface-border bg-surface py-12 text-center ring-0">
          <CardContent className="space-y-2 px-6">
            <FileText className="mx-auto size-8 text-copy-muted" />
            <p className="text-base font-semibold text-copy-primary">
              No Doctor Medical Reports Yet
            </p>
            <p className="text-xs text-copy-muted">
              Reports written by your doctor after consultations appear here
              automatically.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((report) => {
            const hasProtectedFile =
              Boolean(report.fileUrl) &&
              (report.fileUrl!.startsWith("/api/files/") ||
                report.fileUrl!.startsWith("https://"));

            return (
              <Card
                key={report.id}
                className="rounded-2xl border border-surface-border bg-surface py-5 ring-0 transition-colors hover:border-brand/40"
              >
                <CardContent className="space-y-3.5 px-5 text-xs">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-semibold text-copy-primary">
                          {report.title}
                        </span>
                        <span className="rounded-lg border border-brand/30 bg-accent-dim px-2 py-0.5 font-mono text-[10px] font-semibold text-brand">
                          {report.reportType}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-copy-muted">
                        <span className="inline-flex items-center gap-1.5 font-medium text-copy-primary">
                          <Stethoscope className="size-3.5 text-brand" />
                          {report.doctorName}
                          {report.doctorSpecialization && (
                            <span className="font-normal text-brand">
                              ({report.doctorSpecialization})
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 text-copy-secondary">
                          <Building2 className="size-3.5 text-brand" />
                          {report.hospital.name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {report.hospital.area}, {report.hospital.city}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Calendar className="size-3 text-brand" />
                          {new Date(report.recordedAt).toLocaleDateString(
                            "en-IN",
                            { dateStyle: "medium" }
                          )}
                        </span>
                      </div>
                    </div>

                    {hasProtectedFile && report.fileUrl && (
                      <a
                        href={report.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border border-brand/40 bg-accent-dim px-3 text-xs font-semibold text-brand transition-colors hover:bg-brand/20"
                      >
                        Attachment
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>

                  {report.summary && (
                    <div className="rounded-xl border border-surface-border bg-elevated/70 px-4 py-3">
                      <p className="mb-1 text-[10px] font-semibold tracking-wider text-copy-muted uppercase">
                        Doctor&apos;s Clinical Report
                      </p>
                      <p className="whitespace-pre-line leading-relaxed text-copy-primary">
                        {report.summary}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
