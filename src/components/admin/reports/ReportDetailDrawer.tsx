"use client";

import React, { useCallback, useEffect, useState } from "react";
import { formatDateTimeStable, formatLeadAge } from "@/lib/leads/format";
import {
  formatEstimatorPill,
  getReportPublicUrl,
  REPORT_CHANNEL_META,
  REPORT_CHANNELS,
  REPORT_EVENT_META,
  REPORT_STATUS_META,
  REPORT_STATUSES,
  toDateInputValue,
  type AuditReportListItem,
  type ReportChannel,
  type ReportEventRecord,
  type ReportStatus,
} from "@/lib/reports/types";

interface ReportDetailDrawerProps {
  report: AuditReportListItem;
  onClose: () => void;
  onUpdated: (updated: AuditReportListItem) => void;
  onDeleted: (deletedId: string) => void;
}

export default function ReportDetailDrawer({
  report,
  onClose,
  onUpdated,
  onDeleted,
}: ReportDetailDrawerProps) {
  const [events, setEvents] = useState<ReportEventRecord[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [status, setStatus] = useState<ReportStatus>(report.status);
  const [sentVia, setSentVia] = useState<ReportChannel | null>(report.sent_via);
  const [sentDate, setSentDate] = useState<string>(
    report.sent_at ? toDateInputValue(report.sent_at) : ""
  );
  const [notes, setNotes] = useState<string>(report.notes ?? "");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedOutreach, setCopiedOutreach] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sync form fields whenever a different report is selected
  useEffect(() => {
    setStatus(report.status);
    setSentVia(report.sent_via);
    setSentDate(report.sent_at ? toDateInputValue(report.sent_at) : "");
    setNotes(report.notes ?? "");
    setFeedback(null);
    setConfirmDelete(false);
  }, [report.id, report.status, report.sent_via, report.sent_at, report.notes]);

  const fetchDetail = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const res = await fetch(`/api/admin/reports/${report.id}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setEventsError(data?.error ?? "Could not load event history.");
      } else {
        setEvents((data.events ?? []) as ReportEventRecord[]);
        if (data.report) {
          onUpdated(data.report as AuditReportListItem);
        }
      }
    } catch {
      setEventsError("Network error while loading events.");
    } finally {
      setLoadingEvents(false);
    }
  }, [report.id, onUpdated]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const publicUrl = getReportPublicUrl(report.slug);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyOutreach = async () => {
    if (!report.outreach_message) return;
    try {
      await navigator.clipboard.writeText(report.outreach_message);
      setCopiedOutreach(true);
      setTimeout(() => setCopiedOutreach(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const sentAtIso = sentDate
        ? new Date(`${sentDate}T12:00:00.000Z`).toISOString()
        : null;

      let effectiveStatus = status;
      if (effectiveStatus === "not_sent" && (sentVia || sentAtIso)) {
        effectiveStatus = "sent";
      }

      const res = await fetch(`/api/admin/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: effectiveStatus,
          sent_via: sentVia,
          sent_at: sentAtIso,
          notes: notes.trim() ? notes.trim() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.report) {
        setFeedback({
          type: "err",
          text: data?.error ?? "Failed to save changes.",
        });
      } else {
        setStatus(data.report.status);
        onUpdated(data.report as AuditReportListItem);
        if (Array.isArray(data.events)) {
          setEvents(data.events as ReportEventRecord[]);
        }
        setFeedback({ type: "ok", text: "Saved changes." });
      }
    } catch {
      setFeedback({ type: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/reports/${report.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFeedback({
          type: "err",
          text: data?.error ?? "Failed to delete report.",
        });
        setDeleting(false);
        return;
      }
      onDeleted(report.id);
      onClose();
    } catch {
      setFeedback({ type: "err", text: "Network error while deleting." });
      setDeleting(false);
    }
  };

  const statusMeta =
    REPORT_STATUS_META[report.status] ?? REPORT_STATUS_META.not_sent;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${report.company_name} audit report details`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-white/[0.1] bg-[#0a0a0d] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#101014] px-6 py-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.18em] text-[#e89b3c]">
                Audit Report
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono-label text-[9.5px] uppercase tracking-[0.12em] ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <h2 className="mt-1 truncate text-xl font-semibold text-[#f4f0ea]">
              {report.company_name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a09c94]">
              <span className="font-mono text-[11px]">{report.domain}</span>
              {report.recipient_name && (
                <span>· {report.recipient_name}</span>
              )}
              {report.recipient_linkedin && (
                <a
                  href={report.recipient_linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-label text-[10.5px] text-[#e89b3c] hover:underline"
                >
                  LinkedIn ↗
                </a>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a
                href={`/reports/${report.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0a0a0d] px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.13em] text-[#f4f0ea] transition-colors hover:border-[#e89b3c] hover:text-[#e89b3c]"
              >
                Open Report ↗
              </a>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0a0a0d] px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.13em] text-[#a09c94] transition-colors hover:border-[#e89b3c] hover:text-[#f4f0ea]"
              >
                {copiedLink ? "✓ Link Copied" : "Copy Private URL"}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="shrink-0 cursor-pointer rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-xs text-[#a09c94] transition-colors hover:text-[#f4f0ea]"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Outreach Message with 1-Click Copy */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
                Outreach Message
              </span>
              {report.outreach_message && (
                <button
                  type="button"
                  onClick={handleCopyOutreach}
                  className="cursor-pointer rounded-md border border-[#e89b3c]/40 bg-[#e89b3c]/15 px-2.5 py-1 font-mono-label text-[10px] font-semibold uppercase tracking-[0.13em] text-[#e89b3c] transition-colors hover:bg-[#e89b3c]/25"
                >
                  {copiedOutreach ? "✓ Copied" : "Copy Message"}
                </button>
              )}
            </div>
            {report.outreach_message ? (
              <pre className="mt-2.5 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0a0a0d] p-3 font-sans text-xs leading-relaxed text-[#f4f0ea]">
                {report.outreach_message}
              </pre>
            ) : (
              <p className="mt-2 text-xs text-[#66635c]">
                No outreach message attached to this report yet.
              </p>
            )}
          </div>

          {/* Editable Status, Delivery, and Notes */}
          <form
            onSubmit={handleSaveChanges}
            className="rounded-xl border border-white/[0.08] bg-[#101014] p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
                Status, Delivery &amp; Notes
              </span>
              <span className="font-mono text-[10px] text-[#66635c]">
                /reports/{report.slug}
              </span>
            </div>

            <div className="mt-3.5 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="drawer-status"
                    className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
                  >
                    Status
                  </label>
                  <select
                    id="drawer-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ReportStatus)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
                  >
                    {REPORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {REPORT_STATUS_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-sent-date"
                    className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
                  >
                    Sent Date
                  </label>
                  <input
                    id="drawer-sent-date"
                    type="date"
                    value={sentDate}
                    onChange={(e) => setSentDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]">
                    Delivery Channel
                  </span>
                  {sentVia && (
                    <button
                      type="button"
                      onClick={() => setSentVia(null)}
                      className="cursor-pointer font-mono-label text-[9.5px] uppercase tracking-[0.12em] text-[#66635c] hover:text-[#f4f0ea]"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {REPORT_CHANNELS.map((ch) => {
                    const active = sentVia === ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          setSentVia(ch);
                          if (!sentDate) setSentDate(toDateInputValue());
                        }}
                        className={`cursor-pointer rounded-md border px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.12em] transition-colors ${
                          active
                            ? "border-[#e89b3c] bg-[#e89b3c]/20 font-semibold text-[#e89b3c]"
                            : "border-white/[0.1] bg-[#0a0a0d] text-[#a09c94] hover:border-white/[0.2] hover:text-[#f4f0ea]"
                        }`}
                      >
                        {REPORT_CHANNEL_META[ch].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="drawer-notes"
                  className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
                >
                  Notes
                </label>
                <textarea
                  id="drawer-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add outreach notes, replies, or next steps..."
                  className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
                />
              </div>

              {feedback && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    feedback.type === "ok"
                      ? "border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]"
                      : "border-red-500/40 bg-red-500/10 text-red-300"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="cursor-pointer rounded-lg bg-[#e89b3c] px-4 py-2 font-mono-label text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c] disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>

          {/* Full Chronological Event Feed */}
          <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
                  Engagement Event Feed
                </span>
                <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono-label text-[10px] text-[#f4f0ea]">
                  {events.length}
                </span>
              </div>
              <button
                type="button"
                onClick={fetchDetail}
                disabled={loadingEvents}
                className="cursor-pointer font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#a09c94] hover:text-[#e89b3c] disabled:opacity-50"
              >
                {loadingEvents ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {eventsError && (
              <p className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {eventsError}
              </p>
            )}

            {loadingEvents && events.length === 0 ? (
              <p className="mt-4 text-xs text-[#66635c]">
                Loading event history...
              </p>
            ) : events.length === 0 ? (
              <div className="py-6 text-center">
                <p className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#a09c94]">
                  No tracked events yet
                </p>
                <p className="mt-1 text-xs text-[#66635c]">
                  Opens, 75% scroll depth, calculator inputs, markdown copies,
                  and CTA clicks will stream here automatically.
                </p>
              </div>
            ) : (
              <ol className="mt-3.5 space-y-2.5">
                {events.map((ev) => {
                  const meta =
                    REPORT_EVENT_META[ev.event_type] ??
                    REPORT_EVENT_META.report_opened;
                  const p = ev.payload ?? {};
                  const hasEst =
                    p.plan_price !== undefined ||
                    p.visitors !== undefined ||
                    p.loss_pct !== undefined;

                  return (
                    <li
                      key={ev.id}
                      className="rounded-lg border border-white/[0.07] bg-[#0a0a0d] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono-label text-[9.5px] uppercase tracking-[0.12em] ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        <span
                          title={formatDateTimeStable(ev.created_at)}
                          className="font-mono-label text-[10px] text-[#66635c]"
                        >
                          {formatDateTimeStable(ev.created_at)} (
                          {formatLeadAge(ev.created_at)})
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {hasEst && (
                          <span className="inline-flex items-center rounded border border-[#10b981]/30 bg-[#10b981]/10 px-2 py-0.5 font-mono-label text-[10px] text-[#10b981]">
                            {formatEstimatorPill({
                              plan_price: p.plan_price ?? null,
                              visitors: p.visitors ?? null,
                              loss_pct: p.loss_pct ?? null,
                              currency: p.currency ?? null,
                            })}
                          </span>
                        )}
                        {p.cta_label && (
                          <span className="inline-flex items-center rounded border border-[#e89b3c]/30 bg-[#e89b3c]/10 px-2 py-0.5 font-mono-label text-[10px] text-[#e89b3c]">
                            CTA: {p.cta_label}
                          </span>
                        )}
                        {p.device && (
                          <span className="inline-flex items-center rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono-label text-[10px] text-[#a09c94]">
                            Device: {p.device}
                          </span>
                        )}
                        {p.referrer && (
                          <span className="inline-flex items-center rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono-label text-[10px] text-[#a09c94]">
                            Ref: {p.referrer}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Delete Report */}
          <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
            <span className="font-mono-label text-[10px] text-[#66635c]">
              Created {formatDateTimeStable(report.created_at)}
            </span>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="cursor-pointer font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c] hover:text-red-300"
              >
                Delete Report
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-red-300">Confirm?</span>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="cursor-pointer rounded border border-white/[0.1] px-2 py-1 font-mono-label text-[10px] text-[#a09c94]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="cursor-pointer rounded border border-red-500/40 bg-red-500/15 px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.12em] text-red-300 hover:bg-red-500/25 disabled:opacity-60"
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
