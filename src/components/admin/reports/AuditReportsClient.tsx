"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatLeadAge } from "@/lib/leads/format";
import {
  formatEstimatorPill,
  formatShortDate,
  getReportPublicUrl,
  isReportFollowUpDue,
  isReportHighIntent,
  REPORT_CHANNEL_META,
  REPORT_CHANNELS,
  REPORT_STATUS_META,
  REPORT_STATUSES,
  type AuditReportListItem,
  type ReportStatus,
} from "@/lib/reports/types";
import DeliveryPopover from "@/components/admin/reports/DeliveryPopover";
import ReportDetailDrawer from "@/components/admin/reports/ReportDetailDrawer";
import AddReportModal from "@/components/admin/reports/AddReportModal";
import ReportsCalendarView from "@/components/admin/reports/ReportsCalendarView";

interface AuditReportsClientProps {
  initialReports: AuditReportListItem[];
  fetchError: string | null;
  initialFilters: {
    q: string;
    status: string;
    channel: string;
    view: "list" | "calendar";
  };
}

export default function AuditReportsClient({
  initialReports,
  fetchError,
  initialFilters,
}: AuditReportsClientProps) {
  const router = useRouter();
  const [reports, setReports] = useState<AuditReportListItem[]>(initialReports);
  const [viewMode, setViewMode] = useState<"list" | "calendar">(
    initialFilters.view
  );

  // Draft inputs in filter bar (applied on APPLY / Enter, matching /admin/leads)
  const [draftQuery, setDraftQuery] = useState(initialFilters.q);
  const [draftStatus, setDraftStatus] = useState(initialFilters.status);
  const [draftChannel, setDraftChannel] = useState(initialFilters.channel);

  // Active applied filters
  const [appliedQuery, setAppliedQuery] = useState(initialFilters.q);
  const [appliedStatus, setAppliedStatus] = useState(initialFilters.status);
  const [appliedChannel, setAppliedChannel] = useState(initialFilters.channel);

  // Interactive overlays
  const [popoverState, setPopoverState] = useState<{
    reportId: string;
    rect: DOMRect;
  } | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const syncUrlParams = useCallback(
    (next: {
      q: string;
      status: string;
      channel: string;
      view: "list" | "calendar";
    }) => {
      const sp = new URLSearchParams();
      if (next.q.trim()) sp.set("q", next.q.trim());
      if (next.status !== "all") sp.set("status", next.status);
      if (next.channel !== "all") sp.set("channel", next.channel);
      if (next.view !== "list") sp.set("view", next.view);
      const qs = sp.toString();
      router.replace(qs ? `/admin/reports?${qs}` : "/admin/reports", {
        scroll: false,
      });
    },
    [router]
  );

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const nextQ = draftQuery.trim();
    setAppliedQuery(nextQ);
    setAppliedStatus(draftStatus);
    setAppliedChannel(draftChannel);
    syncUrlParams({
      q: nextQ,
      status: draftStatus,
      channel: draftChannel,
      view: viewMode,
    });
  };

  const handleClearFilters = () => {
    setDraftQuery("");
    setDraftStatus("all");
    setDraftChannel("all");
    setAppliedQuery("");
    setAppliedStatus("all");
    setAppliedChannel("all");
    syncUrlParams({
      q: "",
      status: "all",
      channel: "all",
      view: viewMode,
    });
  };

  const handleSwitchView = (nextView: "list" | "calendar") => {
    setViewMode(nextView);
    setPopoverState(null);
    syncUrlParams({
      q: appliedQuery,
      status: appliedStatus,
      channel: appliedChannel,
      view: nextView,
    });
  };

  const handleReportUpdated = useCallback((updated: AuditReportListItem) => {
    setReports((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  }, []);

  const handleReportCreated = useCallback((created: AuditReportListItem) => {
    setReports((prev) => [created, ...prev]);
  }, []);

  const handleReportDeleted = useCallback((deletedId: string) => {
    setReports((prev) => prev.filter((item) => item.id !== deletedId));
    setSelectedReportId((curr) => (curr === deletedId ? null : curr));
  }, []);

  const handleCopyReportLink = async (
    e: React.MouseEvent,
    slug: string
  ) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(getReportPublicUrl(slug));
      setCopiedSlug(slug);
      setTimeout(() => {
        setCopiedSlug((curr) => (curr === slug ? null : curr));
      }, 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  // --- KPI Summary Metrics (computed across all reports) ---
  const kpis = useMemo(() => {
    const nowMs = Date.now();
    const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;

    let sentLast30d = 0;
    let unsentDrafts = 0;
    let openedUnique = 0;
    let highIntentCount = 0;
    let followUpDueCount = 0;

    for (const r of reports) {
      if (r.status === "not_sent") {
        unsentDrafts += 1;
      }

      const sentRefIso = r.sent_at ?? (r.status !== "not_sent" ? r.created_at : null);
      if (sentRefIso) {
        const t = new Date(sentRefIso).getTime();
        if (!Number.isNaN(t) && t >= thirtyDaysAgoMs) {
          sentLast30d += 1;
        }
      }

      if (r.engagement.open_count > 0) {
        openedUnique += 1;
      }
      if (isReportHighIntent(r.engagement)) {
        highIntentCount += 1;
      }
      if (isReportFollowUpDue(r, nowMs)) {
        followUpDueCount += 1;
      }
    }

    return {
      sentLast30d,
      unsentDrafts,
      openedUnique,
      highIntentCount,
      followUpDueCount,
    };
  }, [reports]);

  // --- Filtered Reports ---
  const filteredReports = useMemo(() => {
    const q = appliedQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (appliedStatus !== "all" && r.status !== appliedStatus) {
        return false;
      }
      if (appliedChannel !== "all") {
        if (appliedChannel === "unsent") {
          if (r.sent_via !== null) return false;
        } else if (r.sent_via !== appliedChannel) {
          return false;
        }
      }
      if (q) {
        const matchesCompany = r.company_name.toLowerCase().includes(q);
        const matchesDomain = r.domain.toLowerCase().includes(q);
        const matchesRecipient = (r.recipient_name ?? "")
          .toLowerCase()
          .includes(q);
        const matchesSlug = r.slug.toLowerCase().includes(q);
        if (
          !matchesCompany &&
          !matchesDomain &&
          !matchesRecipient &&
          !matchesSlug
        ) {
          return false;
        }
      }
      return true;
    });
  }, [reports, appliedQuery, appliedStatus, appliedChannel]);

  const hasActiveFilters =
    appliedStatus !== "all" ||
    appliedChannel !== "all" ||
    Boolean(appliedQuery.trim());

  const popoverReport = popoverState
    ? reports.find((r) => r.id === popoverState.reportId) ?? null
    : null;

  const selectedReport = selectedReportId
    ? reports.find((r) => r.id === selectedReportId) ?? null
    : null;

  return (
    <>
      {/* Top Header: 04 / REPORTS | Audit Reports | List/Calendar Toggle + Add Report */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center">
        <div>
          <span className="font-mono-label text-[10px] uppercase tracking-[0.2em] text-[#e89b3c]">
            04 / Reports
          </span>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#f4f0ea]">
            Audit Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* List | Calendar Segmented Toggle */}
          <div
            role="group"
            aria-label="Reports view mode"
            className="inline-flex items-center rounded-lg border border-white/[0.1] bg-[#101014] p-0.5"
          >
            <button
              type="button"
              onClick={() => handleSwitchView("list")}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-mono-label text-[11px] uppercase tracking-[0.14em] transition-colors ${
                viewMode === "list"
                  ? "bg-[#e89b3c] font-semibold !text-[#08080a]"
                  : "text-[#a09c94] hover:text-[#f4f0ea]"
              }`}
            >
              List
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView("calendar")}
              className={`cursor-pointer rounded-md px-3 py-1.5 font-mono-label text-[11px] uppercase tracking-[0.14em] transition-colors ${
                viewMode === "calendar"
                  ? "bg-[#e89b3c] font-semibold !text-[#08080a]"
                  : "text-[#a09c94] hover:text-[#f4f0ea]"
              }`}
            >
              Calendar
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#e89b3c] px-3.5 py-2 font-mono-label text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c]"
          >
            + Add Report
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Database notice: {fetchError}
        </div>
      )}

      {/* 3 KPI Summary Cards (matching /admin/leads) */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
          <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
            Reports sent (30d)
          </span>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-[#f4f0ea]">
              {kpis.sentLast30d}
            </span>
            <span className="text-xs text-[#a09c94]">
              {kpis.unsentDrafts}{" "}
              {kpis.unsentDrafts === 1 ? "unsent draft" : "unsent drafts"}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
          <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
            Opened &amp; engaged
          </span>
          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-[#f4f0ea]">
              {kpis.openedUnique}
            </span>
            {kpis.highIntentCount > 0 ? (
              <span className="inline-flex items-center rounded-full border border-[#10b981]/40 bg-[#10b981]/15 px-2 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#10b981]">
                {kpis.highIntentCount} high intent
              </span>
            ) : (
              <span className="text-xs text-[#a09c94]">
                0 high-intent yet
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
          <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
            Follow-up due
          </span>
          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-semibold text-[#f4f0ea]">
              {kpis.followUpDueCount}
            </span>
            {kpis.followUpDueCount > 0 ? (
              <span className="inline-flex items-center rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] text-red-300">
                &gt; 3d since sent
              </span>
            ) : (
              <span className="text-xs text-[#a09c94]">all caught up</span>
            )}
          </div>
        </div>
      </div>

      {/* Filter Bar (matching /admin/leads) */}
      <form
        onSubmit={handleApplyFilters}
        className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#101014] p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="lg:col-span-2">
          <label
            htmlFor="reports-filter-q"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Search company, domain, or recipient
          </label>
          <input
            id="reports-filter-q"
            type="search"
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            placeholder="Search by company, domain, or recipient..."
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-amber)]"
          />
        </div>

        <div>
          <label
            htmlFor="reports-filter-status"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Status
          </label>
          <select
            id="reports-filter-status"
            value={draftStatus}
            onChange={(e) => setDraftStatus(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-amber)]"
          >
            <option value="all">All statuses</option>
            {REPORT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {REPORT_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="reports-filter-channel"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Channel
          </label>
          <div className="mt-1 flex items-center gap-2">
            <select
              id="reports-filter-channel"
              value={draftChannel}
              onChange={(e) => setDraftChannel(e.target.value)}
              className="w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-amber)]"
            >
              <option value="all">All channels</option>
              <option value="unsent">Unsent</option>
              {REPORT_CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {REPORT_CHANNEL_META[ch].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-lg bg-[#e89b3c] px-3.5 py-2 font-mono-label text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c]"
            >
              Apply
            </button>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-xs text-[#a09c94] sm:col-span-2 lg:col-span-4">
            <span>
              Showing{" "}
              <strong className="text-[#f4f0ea]">
                {filteredReports.length}
              </strong>{" "}
              of {reports.length} reports
            </span>
            <button
              type="button"
              onClick={handleClearFilters}
              className="cursor-pointer font-mono-label text-[10.5px] uppercase tracking-[0.14em] text-[#e89b3c] hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </form>

      {/* Main Content: List View Table or Calendar View */}
      {viewMode === "calendar" ? (
        <ReportsCalendarView
          reports={filteredReports}
          onSelectReport={(report) => setSelectedReportId(report.id)}
        />
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-white/[0.08] bg-[#101014]">
          {filteredReports.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-mono-label text-xs uppercase tracking-[0.16em] text-[#a09c94]">
                No matching audit reports
              </p>
              <p className="mt-1.5 text-xs text-[#66635c]">
                {reports.length === 0
                  ? "Publish reports via steward-lead-agent or click + Add Report to create your first entry."
                  : "Try clearing or adjusting your active search and filter criteria."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-white/[0.02] font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
                    <th className="px-4 py-3.5">Company</th>
                    <th className="px-4 py-3.5">Delivery</th>
                    <th className="px-4 py-3.5">Engagement</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Last Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredReports.map((report) => {
                    const statusMeta =
                      REPORT_STATUS_META[report.status as ReportStatus] ??
                      REPORT_STATUS_META.not_sent;
                    const followUpDue = isReportFollowUpDue(report);
                    const isUnsent =
                      report.status === "not_sent" &&
                      !report.sent_via &&
                      !report.sent_at;
                    const eng = report.engagement;
                    const hasAnyEngagement =
                      eng.open_count > 0 ||
                      eng.has_scroll_75 ||
                      eng.has_calculator_interacted ||
                      eng.has_copied_markdown ||
                      eng.has_cta_clicked;

                    const deliveryLabel = report.sent_via
                      ? REPORT_CHANNEL_META[report.sent_via].shortLabel
                      : "SENT";
                    const deliveryDate = formatShortDate(report.sent_at);

                    return (
                      <tr
                        key={report.id}
                        onClick={() => setSelectedReportId(report.id)}
                        className={`cursor-pointer transition-colors hover:bg-white/[0.03] ${
                          followUpDue ? "bg-red-500/[0.04]" : ""
                        }`}
                      >
                        {/* COMPANY */}
                        <td className="px-4 py-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-[#f4f0ea]">
                                  {report.company_name}
                                </span>
                                <a
                                  href={`/reports/${report.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  title={`Open /reports/${report.slug}`}
                                  aria-label={`Open ${report.company_name} report in new tab`}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded border border-white/[0.1] bg-white/[0.03] text-[#a09c94] transition-colors hover:border-[#e89b3c] hover:text-[#e89b3c]"
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    className="h-3 w-3 fill-none stroke-current stroke-2"
                                  >
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                    <polyline points="15 3 21 3 21 9" />
                                    <line x1="10" y1="14" x2="21" y2="3" />
                                  </svg>
                                </a>
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    handleCopyReportLink(e, report.slug)
                                  }
                                  title="Copy private report URL"
                                  aria-label={`Copy report link for ${report.company_name}`}
                                  className={`inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border transition-colors ${
                                    copiedSlug === report.slug
                                      ? "border-[#10b981]/50 bg-[#10b981]/15 text-[#10b981]"
                                      : "border-white/[0.1] bg-white/[0.03] text-[#a09c94] hover:border-[#e89b3c] hover:text-[#e89b3c]"
                                  }`}
                                >
                                  {copiedSlug === report.slug ? (
                                    <svg
                                      viewBox="0 0 24 24"
                                      className="h-3 w-3 fill-none stroke-current stroke-2.5"
                                    >
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  ) : (
                                    <svg
                                      viewBox="0 0 24 24"
                                      className="h-3 w-3 fill-none stroke-current stroke-2"
                                    >
                                      <rect
                                        x="9"
                                        y="9"
                                        width="13"
                                        height="13"
                                        rx="2"
                                        ry="2"
                                      />
                                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                  )}
                                </button>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#66635c]">
                                <span className="font-mono text-[#a09c94]">
                                  {report.domain}
                                </span>
                                {report.recipient_name && (
                                  <span>· {report.recipient_name}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* DELIVERY */}
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {isUnsent ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPopoverState({
                                  reportId: report.id,
                                  rect: e.currentTarget.getBoundingClientRect(),
                                });
                              }}
                              className="cursor-pointer rounded-lg border border-[#e89b3c]/40 bg-[#e89b3c]/12 px-2.5 py-1 font-mono-label text-[10px] font-semibold uppercase tracking-[0.13em] text-[#e89b3c] transition-colors hover:bg-[#e89b3c]/25"
                            >
                              Mark as Sent
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPopoverState({
                                  reportId: report.id,
                                  rect: e.currentTarget.getBoundingClientRect(),
                                });
                              }}
                              title="Click to edit delivery channel or sent date"
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.12em] text-[#f4f0ea] transition-colors hover:border-[#e89b3c]/60 hover:text-[#e89b3c]"
                            >
                              <span>{deliveryLabel}</span>
                              {deliveryDate && (
                                <>
                                  <span className="text-[#66635c]">·</span>
                                  <span className="normal-case text-[#a09c94]">
                                    {deliveryDate}
                                  </span>
                                </>
                              )}
                            </button>
                          )}
                        </td>

                        {/* ENGAGEMENT */}
                        <td className="px-4 py-3.5">
                          {!hasAnyEngagement ? (
                            <span className="font-mono-label text-[10.5px] text-[#66635c]">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {eng.open_count > 0 && (
                                <span className="inline-flex items-center rounded border border-[#e89b3c]/35 bg-[#e89b3c]/10 px-2 py-0.5 font-mono-label text-[10px] text-[#e89b3c]">
                                  Opened ({eng.open_count}x)
                                </span>
                              )}

                              {eng.has_scroll_75 && (
                                <span className="inline-flex items-center rounded border border-sky-400/35 bg-sky-400/10 px-2 py-0.5 font-mono-label text-[10px] text-sky-300">
                                  75% Read
                                </span>
                              )}

                              {eng.has_calculator_interacted && (
                                <span className="inline-flex items-center rounded border border-[#10b981]/40 bg-[#10b981]/15 px-2 py-0.5 font-mono-label text-[10px] text-[#10b981]">
                                  {eng.latest_estimator
                                    ? formatEstimatorPill(eng.latest_estimator)
                                    : "Calculator"}
                                </span>
                              )}

                              {eng.has_copied_markdown && (
                                <span className="inline-flex items-center rounded border border-purple-400/35 bg-purple-400/12 px-2 py-0.5 font-mono-label text-[10px] text-purple-300">
                                  Copied MD
                                </span>
                              )}

                              {eng.has_cta_clicked && (
                                <span
                                  title={
                                    eng.latest_cta_label
                                      ? `CTA: ${eng.latest_cta_label}`
                                      : "CTA Clicked"
                                  }
                                  className="inline-flex items-center rounded border border-[#10b981]/45 bg-[#10b981]/15 px-2 py-0.5 font-mono-label text-[10px] font-semibold text-[#10b981]"
                                >
                                  CTA Clicked
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* STATUS */}
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>

                            {followUpDue && (
                              <span className="inline-flex items-center rounded-full border border-red-500/45 bg-red-500/15 px-2 py-0.5 font-mono-label text-[9.5px] font-semibold uppercase tracking-[0.12em] text-red-300">
                                Follow-up
                              </span>
                            )}
                          </div>
                        </td>

                        {/* LAST ACTIVITY */}
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono-label text-xs text-[#a09c94]">
                          <div className="inline-flex flex-col items-end">
                            <span className="text-[#f4f0ea]">
                              {formatLeadAge(report.last_activity_at)} →
                            </span>
                            <span className="text-[10px] text-[#66635c]">
                              {report.last_activity_label}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Delivery Popover */}
      {popoverReport && popoverState && (
        <DeliveryPopover
          report={popoverReport}
          anchorRect={popoverState.rect}
          onClose={() => setPopoverState(null)}
          onSaved={handleReportUpdated}
        />
      )}

      {/* Row / Pill Detail Drawer */}
      {selectedReport && (
        <ReportDetailDrawer
          report={selectedReport}
          onClose={() => setSelectedReportId(null)}
          onUpdated={handleReportUpdated}
          onDeleted={handleReportDeleted}
        />
      )}

      {/* Add Report Modal */}
      {addModalOpen && (
        <AddReportModal
          onClose={() => setAddModalOpen(false)}
          onCreated={handleReportCreated}
        />
      )}
    </>
  );
}
