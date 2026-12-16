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
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="editorial-heading">
            Doctor Medical Reports ({reports.length})
          </h1>
          <p className="text-sm text-[#475569]">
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
        <div className="flex flex-wrap gap-2">
          {reportTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`px-3.5 py-1.5 text-xs ${
                selectedType === type ? "glass-pill-active" : "glass-pill-idle"
              }`}
            >
              {type === "ALL" ? `All (${reports.length})` : type}
            </button>
          ))}
        </div>

        <div className="relative flex w-full items-center sm:w-80">
          <Search className="pointer-events-none absolute left-3.5 size-4 text-[#475569]" />
          <input
            type="search"
            placeholder="Search doctor, title, hospital, or note..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="glass-input h-10 w-full rounded-full pr-4 pl-10 text-sm"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-2.5 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-full border border-white/80 bg-white/50 text-[#475569]">
            <FileText className="size-5" />
          </div>
          <p className="text-base font-bold text-[#0F172A]">
            No Doctor Medical Reports Yet
          </p>
          <p className="max-w-md text-sm text-[#475569]">
            Reports written by your doctor after consultations appear here
            automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((report) => {
            const hasProtectedFile =
              Boolean(report.fileUrl) &&
              (report.fileUrl!.startsWith("/api/files/") ||
                report.fileUrl!.startsWith("https://"));

            return (
              <article
                key={report.id}
                className="glass-card flex flex-col gap-4 p-6"
              >
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-[#0F172A]">
                        {report.title}
                      </h2>
                      <span className="rounded-full border border-white/85 bg-[#E7F2FF]/80 px-3 py-0.5 text-xs font-bold text-[#00476E]">
                        {report.reportType}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                        <Stethoscope className="size-3.5 text-[#00685F]" />
                        {report.doctorName}
                        {report.doctorSpecialization && (
                          <span className="font-normal text-[#00685F]">
                            ({report.doctorSpecialization})
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="size-3.5 text-[#00685F]" />
                        {report.hospital.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" />
                        {report.hospital.area}, {report.hospital.city}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[#475569]">
                      <Calendar className="size-3.5 text-[#00685F]" />
                      {new Date(report.recordedAt).toLocaleDateString("en-IN", {
                        dateStyle: "medium",
                      })}
                    </span>
                    {hasProtectedFile && report.fileUrl && (
                      <a
                        href={report.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="glass-btn-primary px-3.5 py-1.5 text-xs"
                      >
                        Attachment
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </header>

                {report.summary && (
                  <div className="glass-inset flex flex-col gap-1.5 p-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#003732]">
                      Doctor&apos;s Clinical Report
                    </span>
                    <p className="max-w-prose whitespace-pre-line text-sm leading-relaxed text-[#0F172A]">
                      {report.summary}
                    </p>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
