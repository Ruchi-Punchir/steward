"use client";

import React, { useMemo, useState } from "react";
import {
  getCalendarEngagementTier,
  REPORT_CHANNEL_META,
  type AuditReportListItem,
} from "@/lib/reports/types";

interface ReportsCalendarViewProps {
  reports: AuditReportListItem[];
  onSelectReport: (report: AuditReportListItem) => void;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toLocalDateKey(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ReportsCalendarView({
  reports,
  onSelectReport,
}: ReportsCalendarViewProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-indexed

  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const reportsByDate = useMemo(() => {
    const map = new Map<string, AuditReportListItem[]>();
    for (const report of reports) {
      if (!report.sent_at) continue;
      const key = toLocalDateKey(report.sent_at);
      if (!key) continue;
      const bucket = map.get(key) ?? [];
      bucket.push(report);
      map.set(key, bucket);
    }
    return map;
  }, [reports]);

  const unsentReports = useMemo(
    () => reports.filter((r) => !r.sent_at),
    [reports]
  );

  // Build 35 or 42 day grid for the active month
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35;

    const cells: {
      dateKey: string;
      dayNum: number;
      inCurrentMonth: boolean;
    }[] = [];

    for (let idx = 0; idx < totalCells; idx++) {
      const cellDate = new Date(viewYear, viewMonth, 1 - startWeekday + idx);
      const y = cellDate.getFullYear();
      const m = cellDate.getMonth();
      const d = cellDate.getDate();
      cells.push({
        dateKey: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        dayNum: d,
        inCurrentMonth: m === viewMonth,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(viewYear, viewMonth, 1));

  const sentThisMonthCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-`;
    let total = 0;
    for (const [key, list] of reportsByDate.entries()) {
      if (key.startsWith(prefix)) total += list.length;
    }
    return total;
  }, [reportsByDate, viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
  };

  return (
    <div className="mt-6 space-y-4">
      <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#101014]">
        {/* Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-white/[0.02] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-[#f4f0ea]">
              {monthLabel}
            </h2>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#a09c94]">
              {sentThisMonthCount} sent
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Color Legend */}
            <div className="hidden items-center gap-3 text-[11px] sm:flex">
              <span className="inline-flex items-center gap-1.5 text-[#a09c94]">
                <span className="h-2 w-2 rounded-full bg-white/40" />
                Sent
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#e89b3c]">
                <span className="h-2 w-2 rounded-full bg-[#e89b3c]" />
                Opened
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#10b981]">
                <span className="h-2 w-2 rounded-full bg-[#10b981]" />
                Interacted / Replied
              </span>
            </div>

            {/* Month Controls */}
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-white/[0.1] bg-[#0a0a0d]">
              <button
                type="button"
                onClick={goPrevMonth}
                className="cursor-pointer px-2.5 py-1.5 font-mono-label text-xs text-[#a09c94] transition-colors hover:bg-white/[0.06] hover:text-[#f4f0ea]"
                aria-label="Previous month"
              >
                ←
              </button>
              <button
                type="button"
                onClick={goToday}
                className="cursor-pointer border-x border-white/[0.08] px-3 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#f4f0ea] transition-colors hover:bg-white/[0.06]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="cursor-pointer px-2.5 py-1.5 font-mono-label text-xs text-[#a09c94] transition-colors hover:bg-white/[0.06] hover:text-[#f4f0ea]"
                aria-label="Next month"
              >
                →
              </button>
            </div>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-white/[0.08] bg-white/[0.02]">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2.5 py-2 font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Monthly Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-white/[0.06]">
          {calendarCells.map((cell) => {
            const dayReports = reportsByDate.get(cell.dateKey) ?? [];
            const isToday = cell.dateKey === todayKey;

            return (
              <div
                key={cell.dateKey}
                className={`min-h-[112px] p-2 transition-colors ${
                  cell.inCurrentMonth ? "" : "opacity-45"
                } ${isToday ? "bg-[#e89b3c]/[0.05]" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-label text-[11px] ${
                      isToday
                        ? "bg-[#e89b3c] font-semibold text-[#0a0a0d]"
                        : "text-[#a09c94]"
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayReports.length > 0 && (
                    <span className="font-mono-label text-[9.5px] text-[#66635c]">
                      {dayReports.length}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 space-y-1">
                  {dayReports.map((report) => {
                    const tier = getCalendarEngagementTier(report);
                    const pillClass =
                      tier === "emerald"
                        ? "border-[#10b981]/45 bg-[#10b981]/15 text-[#10b981] hover:bg-[#10b981]/25"
                        : tier === "amber"
                        ? "border-[#e89b3c]/45 bg-[#e89b3c]/15 text-[#e89b3c] hover:bg-[#e89b3c]/25"
                        : "border-white/[0.14] bg-white/[0.04] text-[#f4f0ea] hover:bg-white/[0.08]";

                    const channelShort = report.sent_via
                      ? REPORT_CHANNEL_META[report.sent_via].label
                      : "";

                    return (
                      <button
                        key={report.id}
                        type="button"
                        onClick={() => onSelectReport(report)}
                        title={`${report.company_name}${channelShort ? ` · ${channelShort}` : ""}${
                          report.engagement.open_count > 0
                            ? ` · Opened ${report.engagement.open_count}x`
                            : ""
                        }`}
                        className={`flex w-full cursor-pointer items-center justify-between gap-1 rounded-md border px-2 py-1 text-left text-[11px] font-medium transition-colors ${pillClass}`}
                      >
                        <span className="truncate">{report.company_name}</span>
                        {report.engagement.open_count > 0 && (
                          <span className="shrink-0 font-mono-label text-[9.5px] opacity-85">
                            {report.engagement.open_count}x
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unsent drafts bar for easy access when in Calendar view */}
      {unsentReports.length > 0 && (
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
              Unscheduled / Unsent Drafts ({unsentReports.length})
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {unsentReports.map((report) => (
              <button
                key={report.id}
                type="button"
                onClick={() => onSelectReport(report)}
                className="cursor-pointer rounded-full border border-white/[0.1] bg-[#0a0a0d] px-3 py-1 text-xs text-[#a09c94] transition-colors hover:border-[#e89b3c] hover:text-[#f4f0ea]"
              >
                {report.company_name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
