"use client";

import * as React from "react";
import {
  Activity,
  Building2,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FileText,
  MapPin,
  Search,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { LiveSyncBadge } from "@/components/layout/live-sync-badge";
import { useLiveSync } from "@/lib/hooks/use-live-sync";
import { formatWeightDisplay, hasAnyVitals } from "@/lib/vitals";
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

  function getReportCategoryIcon(type: string) {
    if (type === "ALL") return Sparkles;
    if (type === "Consultation Report") return Stethoscope;
    if (type === "Clinical Assessment") return ClipboardList;
    if (type === "Follow-Up Summary") return CalendarCheck2;
    if (type === "Discharge Summary") return FileCheck2;
    return FileText;
  }

  return (
    <section className="space-y-6">
      <LiveSyncBadge
        isSyncing={isSyncing}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={syncNow}
      />

      {/* Cardless Floating Search & Icon Category Strip */}
      <div className="space-y-4">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 z-10 size-5 text-[#475569]" />
          <input
            type="search"
            placeholder="Search doctor, report title, hospital, or clinical note..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-12 w-full rounded-full border border-white/95 bg-white/85 pr-10 pl-12 text-sm font-medium text-[#0F172A] shadow-md shadow-[#00685F]/8 backdrop-blur-xl placeholder:text-[#64748B] transition-all focus:border-[#00685F]/60 focus:bg-white focus:ring-2 focus:ring-[#00685F]/20 focus:outline-none sm:h-[52px] sm:text-base"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-3.5 z-10 flex size-6 items-center justify-center rounded-full bg-slate-200/80 text-[#475569] transition-colors hover:bg-slate-300/80 hover:text-[#0F172A]"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Icon Category Bar with Bottom Divider Line */}
        <div className="border-b border-slate-300/50">
          <div
            role="tablist"
            aria-label="Report categories"
            className="no-scrollbar flex items-center gap-6 overflow-x-auto pt-1 sm:gap-9"
          >
            {reportTypes.map((type) => {
              const Icon = getReportCategoryIcon(type);
              const isActive = selectedType === type;
              const count =
                type === "ALL"
                  ? reports.length
                  : reports.filter((r) => r.reportType === type).length;

              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedType(type)}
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
                      {type === "ALL" ? "All Reports" : type}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-[#00685F]/15 text-[#003732]"
                          : "bg-white/65 text-[#64748B]"
                      }`}
                    >
                      {count}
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

                {hasAnyVitals(report.vitals) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[#A7DFC6] bg-[#E8F8F0]/90 px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#1E293B] uppercase">
                      <Activity className="size-3.5 text-[#1E7A56]" />
                      VITAL SIGNS:
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#475569] uppercase">
                        BP
                      </span>
                      <span className="rounded-md border border-[#1E7A56]/60 bg-white/90 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41]">
                        {report.vitals.bp ? `${report.vitals.bp} MMHG` : "—"}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#475569] uppercase">
                        PULSE
                      </span>
                      <span className="rounded-md border border-[#1E7A56]/60 bg-white/90 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41]">
                        {report.vitals.pulse !== null
                          ? `${report.vitals.pulse} BPM`
                          : "—"}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#475569] uppercase">
                        WEIGHT
                      </span>
                      <span className="rounded-md border border-[#1E7A56]/60 bg-white/90 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41]">
                        {formatWeightDisplay(report.vitals.weightKg)}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#475569] uppercase">
                        SUGAR
                      </span>
                      <span className="rounded-md border border-[#1E7A56]/60 bg-white/90 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[#135D41]">
                        {report.vitals.sugar !== null
                          ? `${report.vitals.sugar} mg/dL`
                          : "—"}
                      </span>
                    </div>
                  </div>
                )}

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
