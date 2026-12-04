"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  REPORT_CHANNEL_META,
  REPORT_CHANNELS,
  toDateInputValue,
  type AuditReportListItem,
  type ReportChannel,
} from "@/lib/reports/types";

interface DeliveryPopoverProps {
  report: AuditReportListItem;
  anchorRect: DOMRect;
  onClose: () => void;
  onSaved: (updated: AuditReportListItem) => void;
}

export default function DeliveryPopover({
  report,
  anchorRect,
  onClose,
  onSaved,
}: DeliveryPopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [channel, setChannel] = useState<ReportChannel>(
    report.sent_via ?? "linkedin_dm"
  );
  const [sentDate, setSentDate] = useState<string>(
    toDateInputValue(report.sent_at)
  );
  const [note, setNote] = useState<string>(report.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [onClose]);

  // Compute safe viewport-clamped position below (or above if near bottom) the trigger
  const popoverWidth = 312;
  const estimatedHeight = 310;
  const viewportW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;

  let left = anchorRect.left;
  if (left + popoverWidth > viewportW - 16) {
    left = Math.max(16, viewportW - popoverWidth - 16);
  }
  let top = anchorRect.bottom + 8;
  if (top + estimatedHeight > viewportH - 16) {
    top = Math.max(16, anchorRect.top - estimatedHeight - 8);
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      // Combine selected local date with noon UTC to avoid timezone date shifts
      const sentAtIso = sentDate
        ? new Date(`${sentDate}T12:00:00.000Z`).toISOString()
        : new Date().toISOString();

      const nextStatus =
        report.status === "not_sent" ? "sent" : report.status;

      const res = await fetch(`/api/admin/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sent_via: channel,
          sent_at: sentAtIso,
          notes: note.trim() ? note.trim() : null,
          status: nextStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.report) {
        setError(data?.error ?? "Failed to save delivery details.");
        setSaving(false);
        return;
      }

      onSaved(data.report as AuditReportListItem);
      onClose();
    } catch {
      setError("Network error while saving delivery.");
      setSaving(false);
    }
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Log delivery for ${report.company_name}`}
      style={{ top, left, width: popoverWidth }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 rounded-xl border border-white/[0.14] bg-[#101014] p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
        <div className="min-w-0">
          <span className="block font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#e89b3c]">
            Log Delivery
          </span>
          <p className="truncate text-xs font-medium text-[#f4f0ea]">
            {report.company_name}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close delivery popover"
          className="cursor-pointer rounded-md px-1.5 py-0.5 text-xs text-[#66635c] hover:bg-white/[0.06] hover:text-[#f4f0ea]"
        >
          ✕
        </button>
      </div>

      <form onSubmit={handleSave} className="mt-3 space-y-3">
        <div>
          <span className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]">
            Channel
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {REPORT_CHANNELS.map((ch) => {
              const active = channel === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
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
            htmlFor={`delivery-date-${report.id}`}
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Sent date
          </label>
          <input
            id={`delivery-date-${report.id}`}
            type="date"
            value={sentDate}
            onChange={(e) => setSentDate(e.target.value)}
            required
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-1.5 text-xs text-[#f4f0ea] focus:border-[#e89b3c]"
          />
        </div>

        <div>
          <label
            htmlFor={`delivery-note-${report.id}`}
            className="block font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#66635c]"
          >
            Short note (optional)
          </label>
          <input
            id={`delivery-note-${report.id}`}
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Sent Loom + link to founder"
            maxLength={300}
            className="mt-1 w-full rounded-lg border border-white/[0.1] bg-[#0a0a0d] px-3 py-1.5 text-xs text-[#f4f0ea] placeholder-[#66635c] focus:border-[#e89b3c]"
          />
        </div>

        {error && (
          <p className="rounded-md border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.14em] text-[#a09c94] transition-colors hover:text-[#f4f0ea]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="cursor-pointer rounded-lg bg-[#e89b3c] px-3.5 py-1.5 font-mono-label text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c] disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
