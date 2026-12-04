"use client";

import React, { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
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

interface ReportDetailClientProps {
  initialReport: AuditReportListItem;
  initialEvents: ReportEventRecord[];
}

export default function ReportDetailClient({
  initialReport,
  initialEvents,
}: ReportDetailClientProps) {
  const router = useRouter();
  const [report, setReport] = useState<AuditReportListItem>(initialReport);
  const [events, setEvents] = useState<ReportEventRecord[]>(initialEvents);
  const [refreshingEvents, setRefreshingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [status, setStatus] = useState<ReportStatus>(initialReport.status);
  const [sentVia, setSentVia] = useState<ReportChannel | null>(
    initialReport.sent_via
  );
  const [sentDate, setSentDate] = useState<string>(
    initialReport.sent_at ? toDateInputValue(initialReport.sent_at) : ""
  );
  const [notes, setNotes] = useState<string>(initialReport.notes ?? "");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedOutreach, setCopiedOutreach] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const publicUrl = getReportPublicUrl(report.slug);

  const handleRefreshEvents = useCallback(async () => {
    setRefreshingEvents(true);
    setEventsError(null);
    try {
      const res = await fetch(`/api/admin/reports/${report.id}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setEventsError(data?.error ?? "Could not refresh events.");
      } else {
        if (data.report) setReport(data.report as AuditReportListItem);
        setEvents((data.events ?? []) as ReportEventRecord[]);
      }
    } catch {
      setEventsError("Network error while refreshing events.");
    } finally {
      setRefreshingEvents(false);
    }
  }, [report.id]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyOutreach = async () => {
    if (!report.outreach_message) return;
    try {
      await navigator.clipboard.writeText(report.outreach_message);
      setCopiedOutreach(true);
      setTimeout(() => setCopiedOutreach(false), 1800);
    } catch {
      // ignore clipboard errors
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
        const updated = data.report as AuditReportListItem;
        setReport(updated);
        setStatus(updated.status);
        if (Array.isArray(data.events)) {
          setEvents(data.events as ReportEventRecord[]);
        }
        setFeedback({ type: "ok", text: "Saved changes." });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Network error while saving." });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setFeedback(null);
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
      router.push("/admin/reports");
      router.refresh();
    } catch {
      setFeedback({ type: "err", text: "Network error while deleting." });
      setDeleting(false);
    }
  };

  const eng = report.engagement;
  const hasAnyEngagement =
    eng.open_count > 0 ||
    eng.has_scroll_75 ||
    eng.has_calculator_interacted ||
    eng.has_copied_markdown ||
    eng.has_cta_clicked;

  return (
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left 7 columns: Overview, Outreach Message, Chronological Event Feed */}
      <div className="space-y-6 lg:col-span-7">
        {/* Report Overview & Live Engagement Summary */}
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <span className="font-mono-label text-[10px] uppercase tracking-[0.18em] text-[#e89b3c]">
                Private Report Details
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#a09c94]">
                <span>
                  Domain:{" "}
                  <strong className="font-mono text-[#f4f0ea]">
                    {report.domain}
                  </strong>
                </span>
                {report.recipient_name && (
                  <span>
                    Recipient:{" "}
                    <strong className="text-[#f4f0ea]">
                      {report.recipient_name}
                    </strong>
                  </span>
                )}
                {report.recipient_linkedin && (
                  <a
                    href={report.recipient_linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-label text-[11px] text-[#e89b3c] hover:underline"
                  >
                    LinkedIn Profile ↗
                  </a>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="cursor-pointer rounded-lg border border-white/[0.12] bg-[#0a0a0d] px-3 py-1.5 font-mono-label text-[10.5px] uppercase tracking-[0.14em] text-[#f4f0ea] transition-colors hover:border-[#e89b3c] hover:text-[#e89b3c]"
            >
              {copiedLink ? "✓ Link Copied" : "Copy Private URL"}
            </button>
          </div>

          <div className="mt-4">
            <span className="block font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
              Engagement Summary
            </span>
            {!hasAnyEngagement ? (
              <p className="mt-2 text-xs text-[#66635c]">
                No engagement events recorded yet.
              </p>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {eng.open_count > 0 && (
                  <span className="inline-flex items-center rounded border border-[#e89b3c]/35 bg-[#e89b3c]/10 px-2.5 py-1 font-mono-label text-[10.5px] text-[#e89b3c]">
                    Opened ({eng.open_count}x)
                  </span>
                )}
                {eng.has_scroll_75 && (
                  <span className="inline-flex items-center rounded border border-sky-400/35 bg-sky-400/10 px-2.5 py-1 font-mono-label text-[10.5px] text-sky-300">
                    75% Read
                  </span>
                )}
                {eng.has_calculator_interacted && (
                  <span className="inline-flex items-center rounded border border-[#10b981]/40 bg-[#10b981]/15 px-2.5 py-1 font-mono-label text-[10.5px] text-[#10b981]">
                    {eng.latest_estimator
                      ? formatEstimatorPill(eng.latest_estimator)
                      : "Calculator"}
                  </span>
                )}
                {eng.has_copied_markdown && (
                  <span className="inline-flex items-center rounded border border-purple-400/35 bg-purple-400/12 px-2.5 py-1 font-mono-label text-[10.5px] text-purple-300">
                    Copied MD ({eng.copied_markdown_count}x)
                  </span>
                )}
                {eng.has_cta_clicked && (
                  <span className="inline-flex items-center rounded border border-[#10b981]/45 bg-[#10b981]/15 px-2.5 py-1 font-mono-label text-[10.5px] font-semibold text-[#10b981]">
                    CTA Clicked
                    {eng.latest_cta_label ? `: ${eng.latest_cta_label}` : ""}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Outreach Message with 1-Click Copy */}
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
              Outreach Message
            </span>
            {report.outreach_message && (
              <button
                type="button"
                onClick={handleCopyOutreach}
                className="cursor-pointer rounded-md border border-[#e89b3c]/40 bg-[#e89b3c]/15 px-3 py-1 font-mono-label text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#e89b3c] transition-colors hover:bg-[#e89b3c]/25"
              >
                {copiedOutreach ? "✓ Copied" : "Copy Message"}
              </button>
            )}
          </div>

          {report.outreach_message ? (
            <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-white/[0.06] bg-[#0a0a0d] p-4 font-sans text-xs leading-relaxed text-[#f4f0ea]">
              {report.outreach_message}
            </pre>
          ) : (
            <p className="mt-2.5 text-xs text-[#66635c]">
              No outreach message attached to this report yet.
            </p>
          )}
        </div>

        {/* Full Chronological Engagement Event Feed */}
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-6">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
                Chronological Event Feed
              </span>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono-label text-[10px] text-[#f4f0ea]">
                {events.length}
              </span>
            </div>

            <button
              type="button"
              onClick={handleRefreshEvents}
              disabled={refreshingEvents}
              className="cursor-pointer font-mono-label text-[10.5px] uppercase tracking-[0.14em] text-[#a09c94] transition-colors hover:text-[#e89b3c] disabled:opacity-50"
            >
              {refreshingEvents ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {eventsError && (
            <p className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {eventsError}
            </p>
          )}

          {events.length === 0 ? (
            <div className="py-8 text-center">
              <p className="font-mono-label text-xs uppercase tracking-[0.14em] text-[#a09c94]">
                No tracked events yet
              </p>
              <p className="mt-1.5 text-xs text-[#66635c]">
                Opens, 75% scroll depth, calculator inputs, markdown copies, and
                CTA clicks will stream here automatically.
              </p>
            </div>
          ) : (
            <ol className="mt-4 space-y-2.5">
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
                    className="rounded-lg border border-white/[0.07] bg-[#0a0a0d] p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="font-mono-label text-[10.5px] text-[#66635c]">
                        {formatDateTimeStable(ev.created_at)} (
                        {formatLeadAge(ev.created_at)})
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {hasEst && (
                        <span className="inline-flex items-center rounded border border-[#10b981]/30 bg-[#10b981]/10 px-2 py-0.5 font-mono-label text-[10.5px] text-[#10b981]">
                          {formatEstimatorPill({
                            plan_price: p.plan_price ?? null,
                            visitors: p.visitors ?? null,
                            loss_pct: p.loss_pct ?? null,
                            currency: p.currency ?? null,
                          })}
                        </span>
                      )}
                      {p.cta_label && (
                        <span className="inline-flex items-center rounded border border-[#e89b3c]/30 bg-[#e89b3c]/10 px-2 py-0.5 font-mono-label text-[10.5px] text-[#e89b3c]">
                          CTA: {p.cta_label}
                        </span>
                      )}
                      {p.scope && (
                        <span className="inline-flex items-center rounded border border-purple-400/30 bg-purple-400/10 px-2 py-0.5 font-mono-label text-[10.5px] text-purple-300">
                          Scope: {p.scope}
                        </span>
                      )}
                      {p.device && (
                        <span className="inline-flex items-center rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono-label text-[10.5px] text-[#a09c94]">
                          Device: {p.device}
                        </span>
                      )}
                      {p.referrer && (
                        <span className="inline-flex items-center rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono-label text-[10.5px] text-[#a09c94]">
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
      </div>

      {/* Right 5 columns: Editable Status, Delivery, Notes & Danger Zone */}
      <div className="space-y-6 lg:col-span-5">
        <form
          onSubmit={handleSaveChanges}
          className="rounded-xl border border-white/[0.08] bg-[#101014] p-6"
        >
          <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#66635c]">
            Status, Delivery &amp; Notes
          </span>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="detail-status"
                className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
              >
                Status
              </label>
              <select
                id="detail-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ReportStatus)}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
              >
                {REPORT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {REPORT_STATUS_META[st].label}
                  </option>
                ))}
              </select>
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
                      className={`cursor-pointer rounded-md border px-2.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em] transition-colors ${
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
                htmlFor="detail-sent-date"
                className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
              >
                Sent Date
              </label>
              <input
                id="detail-sent-date"
                type="date"
                value={sentDate}
                onChange={(e) => setSentDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
              />
            </div>

            <div>
              <label
                htmlFor="detail-notes"
                className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
              >
                Internal Notes
              </label>
              <textarea
                id="detail-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add outreach notes, replies, or next steps..."
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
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

            <button
              type="submit"
              disabled={saving}
              className="w-full cursor-pointer rounded-lg bg-[#e89b3c] px-4 py-2.5 font-mono-label text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>

        {/* Metadata & Delete */}
        <div className="rounded-xl border border-white/[0.08] bg-[#101014] p-5">
          <div className="space-y-1.5 text-xs text-[#a09c94]">
            <p>
              Created:{" "}
              <span className="font-mono text-[#f4f0ea]">
                {formatDateTimeStable(report.created_at)}
              </span>
            </p>
            <p>
              Private URL:{" "}
              <a
                href={`/reports/${report.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[#e89b3c] hover:underline"
              >
                /reports/{report.slug}
              </a>
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="cursor-pointer font-mono-label text-[10.5px] uppercase tracking-[0.14em] text-[#66635c] transition-colors hover:text-red-300"
              >
                Delete Report
              </button>
            ) : (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs text-red-300">
                  Delete report &amp; events?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="cursor-pointer rounded border border-white/[0.1] px-2.5 py-1 font-mono-label text-[10px] text-[#a09c94]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="cursor-pointer rounded border border-red-500/40 bg-red-500/15 px-3 py-1 font-mono-label text-[10px] uppercase tracking-[0.12em] text-red-300 hover:bg-red-500/25 disabled:opacity-60"
                  >
                    {deleting ? "Deleting..." : "Confirm Delete"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
