"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  REPORT_CHANNEL_META,
  REPORT_CHANNELS,
  REPORT_STATUS_META,
  REPORT_STATUSES,
  slugifyReportSlug,
  toDateInputValue,
  type ReportChannel,
  type ReportStatus,
} from "@/lib/reports/types";

export default function NewReportClient() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [domain, setDomain] = useState("");
  const [slug, setSlug] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientLinkedin, setRecipientLinkedin] = useState("");
  const [outreachMessage, setOutreachMessage] = useState("");
  const [status, setStatus] = useState<ReportStatus>("not_sent");
  const [sentVia, setSentVia] = useState<ReportChannel | "">("");
  const [sentDate, setSentDate] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [reportHtml, setReportHtml] = useState("");
  const [showHtmlInput, setShowHtmlInput] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSlug = slugifyReportSlug(slug || companyName || domain);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const sentAtIso = sentDate
        ? new Date(`${sentDate}T12:00:00.000Z`).toISOString()
        : null;

      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyName.trim(),
          domain: domain.trim(),
          slug: slug.trim() || undefined,
          recipient_name: recipientName.trim() || null,
          recipient_linkedin: recipientLinkedin.trim() || null,
          outreach_message: outreachMessage.trim() || null,
          report_html: reportHtml.trim() ? reportHtml : null,
          status,
          sent_via: sentVia || null,
          sent_at: sentAtIso,
          notes: notes.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.report) {
        setError(data?.error ?? "Failed to add report.");
        setSubmitting(false);
        return;
      }

      router.push(`/admin/reports/${data.report.id}`);
      router.refresh();
    } catch {
      setError("Network error while creating report.");
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 max-w-2xl space-y-5 rounded-xl border border-white/[0.08] bg-[#101014] p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="new-company"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Company Name *
          </label>
          <input
            id="new-company"
            type="text"
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Acme SaaS"
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        </div>

        <div>
          <label
            htmlFor="new-domain"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Domain *
          </label>
          <input
            id="new-domain"
            type="text"
            required
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="acme.io"
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="new-slug"
          className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
        >
          URL Slug (optional)
        </label>
        <input
          id="new-slug"
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="acme-saas-audit"
          className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 font-mono text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
        />
        {previewSlug && (
          <p className="mt-1 font-mono text-[10.5px] text-[#66635c]">
            Private URL: /reports/{previewSlug}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="new-recipient"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Recipient Name
          </label>
          <input
            id="new-recipient"
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Jane Founder"
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        </div>

        <div>
          <label
            htmlFor="new-linkedin"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Recipient LinkedIn
          </label>
          <input
            id="new-linkedin"
            type="url"
            value={recipientLinkedin}
            onChange={(e) => setRecipientLinkedin(e.target.value)}
            placeholder="https://linkedin.com/in/..."
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="new-status"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Status
          </label>
          <select
            id="new-status"
            value={status}
            onChange={(e) => {
              const next = e.target.value as ReportStatus;
              setStatus(next);
              if (next === "sent" && !sentDate) {
                setSentDate(toDateInputValue());
              }
            }}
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
          <label
            htmlFor="new-channel"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Channel
          </label>
          <select
            id="new-channel"
            value={sentVia}
            onChange={(e) => {
              const next = e.target.value as ReportChannel | "";
              setSentVia(next);
              if (next && !sentDate) {
                setSentDate(toDateInputValue());
              }
            }}
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
          >
            <option value="">Not sent yet</option>
            {REPORT_CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {REPORT_CHANNEL_META[ch].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="new-sent-date"
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Sent Date
          </label>
          <input
            id="new-sent-date"
            type="date"
            value={sentDate}
            onChange={(e) => setSentDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="new-outreach"
          className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
        >
          Outreach Message
        </label>
        <textarea
          id="new-outreach"
          rows={4}
          value={outreachMessage}
          onChange={(e) => setOutreachMessage(e.target.value)}
          placeholder="Paste the outreach DM/email message for 1-click copy..."
          className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
        />
      </div>

      <div>
        <label
          htmlFor="new-notes"
          className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
        >
          Internal Notes
        </label>
        <input
          id="new-notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any context or follow-up reminder..."
          className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
        />
      </div>

      <div className="border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={() => setShowHtmlInput((prev) => !prev)}
          className="cursor-pointer font-mono-label text-[10.5px] uppercase tracking-[0.14em] text-[#a09c94] hover:text-[#e89b3c]"
        >
          {showHtmlInput ? "− Hide Report HTML" : "+ Paste Report HTML (optional)"}
        </button>

        {showHtmlInput && (
          <textarea
            rows={6}
            value={reportHtml}
            onChange={(e) => setReportHtml(e.target.value)}
            placeholder="<!doctype html><html>...</html>"
            className="mt-2 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3.5 py-2 font-mono text-[11px] text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-white/[0.08] pt-4">
        <Link
          href="/admin/reports"
          className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.14em] text-[#a09c94] transition-colors hover:text-[#f4f0ea]"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="cursor-pointer rounded-lg bg-[#e89b3c] px-5 py-2 font-mono-label text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c] disabled:opacity-60"
        >
          {submitting ? "Creating..." : "Create Report"}
        </button>
      </div>
    </form>
  );
}
