import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  createEmptyEngagement,
  REPORT_EVENT_META,
  type AuditReportListItem,
  type ReportChannel,
  type ReportEngagementSummary,
  type ReportEstimatorSnapshot,
  type ReportEventPayload,
  type ReportEventRecord,
  type ReportEventType,
  type ReportStatus,
} from "@/lib/reports/types";

export const AUDIT_REPORT_LIST_COLUMNS =
  "id, slug, company_name, domain, recipient_name, recipient_linkedin, outreach_message, status, sent_via, sent_at, notes, created_at";

interface RawAuditReportRow {
  id: string;
  slug: string;
  company_name: string;
  domain: string;
  recipient_name: string | null;
  recipient_linkedin: string | null;
  outreach_message: string | null;
  status: ReportStatus;
  sent_via: ReportChannel | null;
  sent_at: string | null;
  notes: string | null;
  created_at: string;
}

interface RawReportEventRow {
  id: string;
  report_slug: string;
  event_type: ReportEventType;
  payload: Record<string, unknown> | null;
  created_at: string;
}

function extractEstimator(
  payload: Record<string, unknown> | null | undefined
): ReportEstimatorSnapshot | null {
  if (!payload || typeof payload !== "object") return null;
  const plan_price =
    typeof payload.plan_price === "number" || typeof payload.plan_price === "string"
      ? payload.plan_price
      : null;
  const visitors =
    typeof payload.visitors === "number" || typeof payload.visitors === "string"
      ? payload.visitors
      : null;
  const loss_pct =
    typeof payload.loss_pct === "number" || typeof payload.loss_pct === "string"
      ? payload.loss_pct
      : null;
  const currency =
    typeof payload.currency === "string" && payload.currency.trim()
      ? payload.currency.trim()
      : null;

  if (plan_price === null && visitors === null && loss_pct === null) {
    return null;
  }

  return { plan_price, visitors, loss_pct, currency };
}

export function aggregateReportEvents(
  events: RawReportEventRow[]
): Map<string, ReportEngagementSummary> {
  const map = new Map<string, ReportEngagementSummary>();

  // Expect events sorted by created_at DESC so first seen per slug is the latest
  for (const ev of events) {
    let summary = map.get(ev.report_slug);
    if (!summary) {
      summary = createEmptyEngagement();
      map.set(ev.report_slug, summary);
    }

    summary.total_events += 1;

    if (!summary.last_event_at) {
      summary.last_event_at = ev.created_at;
      summary.last_event_type = ev.event_type;
    }

    switch (ev.event_type) {
      case "report_opened":
        summary.open_count += 1;
        break;
      case "scroll_75":
        summary.scroll_75_count += 1;
        summary.has_scroll_75 = true;
        break;
      case "calculator_interacted": {
        summary.calculator_count += 1;
        summary.has_calculator_interacted = true;
        if (!summary.latest_estimator) {
          const snap = extractEstimator(ev.payload);
          if (snap) {
            summary.latest_estimator = snap;
          }
        }
        break;
      }
      case "copied_markdown":
        summary.copied_markdown_count += 1;
        summary.has_copied_markdown = true;
        break;
      case "cta_clicked":
        summary.cta_clicked_count += 1;
        summary.has_cta_clicked = true;
        if (
          !summary.latest_cta_label &&
          ev.payload &&
          typeof ev.payload.cta_label === "string" &&
          ev.payload.cta_label.trim()
        ) {
          summary.latest_cta_label = ev.payload.cta_label.trim();
        }
        break;
    }
  }

  return map;
}

export function hydrateReportListItem(
  row: RawAuditReportRow,
  engagement: ReportEngagementSummary
): AuditReportListItem {
  const candidates: { ts: number; iso: string; label: string }[] = [];

  if (engagement.last_event_at && engagement.last_event_type) {
    const t = new Date(engagement.last_event_at).getTime();
    if (!Number.isNaN(t)) {
      candidates.push({
        ts: t,
        iso: engagement.last_event_at,
        label: REPORT_EVENT_META[engagement.last_event_type].shortLabel,
      });
    }
  }

  if (row.sent_at) {
    const t = new Date(row.sent_at).getTime();
    if (!Number.isNaN(t)) {
      candidates.push({
        ts: t,
        iso: row.sent_at,
        label: "Sent",
      });
    }
  }

  const createdTs = new Date(row.created_at).getTime();
  candidates.push({
    ts: Number.isNaN(createdTs) ? 0 : createdTs,
    iso: row.created_at,
    label: "Created",
  });

  candidates.sort((a, b) => b.ts - a.ts);
  const latest = candidates[0];

  return {
    id: row.id,
    slug: row.slug,
    company_name: row.company_name,
    domain: row.domain,
    recipient_name: row.recipient_name,
    recipient_linkedin: row.recipient_linkedin,
    outreach_message: row.outreach_message,
    status: row.status,
    sent_via: row.sent_via,
    sent_at: row.sent_at,
    notes: row.notes,
    created_at: row.created_at,
    engagement,
    last_activity_at: latest.iso,
    last_activity_label: latest.label,
  };
}

export async function listAuditReportsWithEngagement(): Promise<{
  reports: AuditReportListItem[];
  error: string | null;
}> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return {
      reports: [],
      error: "Supabase service client is not configured.",
    };
  }

  const { data: reportRows, error: reportsError } = await supabase
    .from("audit_reports")
    .select(AUDIT_REPORT_LIST_COLUMNS)
    .order("created_at", { ascending: false });

  if (reportsError) {
    return { reports: [], error: reportsError.message };
  }

  const rows = (reportRows ?? []) as RawAuditReportRow[];
  if (rows.length === 0) {
    return { reports: [], error: null };
  }

  const slugs = rows.map((r) => r.slug);
  const { data: eventRows, error: eventsError } = await supabase
    .from("report_events")
    .select("id, report_slug, event_type, payload, created_at")
    .in("report_slug", slugs)
    .order("created_at", { ascending: false });

  if (eventsError) {
    // Still return reports gracefully even if event fetch had an issue
    const fallback = rows.map((r) =>
      hydrateReportListItem(r, createEmptyEngagement())
    );
    return { reports: fallback, error: eventsError.message };
  }

  const engagementBySlug = aggregateReportEvents(
    (eventRows ?? []) as RawReportEventRow[]
  );

  const hydrated = rows.map((r) =>
    hydrateReportListItem(
      r,
      engagementBySlug.get(r.slug) ?? createEmptyEngagement()
    )
  );

  return { reports: hydrated, error: null };
}

export async function getAuditReportDetailById(id: string): Promise<{
  report: AuditReportListItem | null;
  events: ReportEventRecord[];
  error: string | null;
}> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return {
      report: null,
      events: [],
      error: "Supabase service client is not configured.",
    };
  }

  const { data: reportRow, error: reportError } = await supabase
    .from("audit_reports")
    .select(AUDIT_REPORT_LIST_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (reportError) {
    return { report: null, events: [], error: reportError.message };
  }

  if (!reportRow) {
    return { report: null, events: [], error: null };
  }

  const row = reportRow as RawAuditReportRow;

  const { data: eventRows, error: eventsError } = await supabase
    .from("report_events")
    .select("id, report_slug, event_type, payload, created_at")
    .eq("report_slug", row.slug)
    .order("created_at", { ascending: false });

  const rawEvents = (eventRows ?? []) as RawReportEventRow[];
  const engagementMap = aggregateReportEvents(rawEvents);
  const engagement = engagementMap.get(row.slug) ?? createEmptyEngagement();

  const events: ReportEventRecord[] = rawEvents.map((e) => ({
    id: e.id,
    report_slug: e.report_slug,
    event_type: e.event_type,
    payload: (e.payload ?? {}) as ReportEventPayload,
    created_at: e.created_at,
  }));

  return {
    report: hydrateReportListItem(row, engagement),
    events,
    error: eventsError ? eventsError.message : null,
  };
}
