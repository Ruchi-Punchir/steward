export const REPORT_STATUSES = [
  "not_sent",
  "sent",
  "replied",
  "booked",
  "archived",
] as const;

export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_CHANNELS = [
  "linkedin_dm",
  "email",
  "x_dm",
  "whatsapp",
  "other",
] as const;

export type ReportChannel = (typeof REPORT_CHANNELS)[number];

export const REPORT_EVENT_TYPES = [
  "report_opened",
  "scroll_75",
  "calculator_interacted",
  "copied_markdown",
  "cta_clicked",
] as const;

export type ReportEventType = (typeof REPORT_EVENT_TYPES)[number];

export interface ReportEventPayload {
  device?: string;
  referrer?: string;
  plan_price?: number | string;
  visitors?: number | string;
  loss_pct?: number | string;
  currency?: string;
  cta_label?: string;
  scope?: string;
}

export interface ReportEventRecord {
  id: string;
  report_slug: string;
  event_type: ReportEventType;
  payload: ReportEventPayload;
  created_at: string;
}

export interface ReportEstimatorSnapshot {
  plan_price: number | string | null;
  visitors: number | string | null;
  loss_pct: number | string | null;
  currency: string | null;
}

export interface ReportEngagementSummary {
  open_count: number;
  scroll_75_count: number;
  has_scroll_75: boolean;
  calculator_count: number;
  has_calculator_interacted: boolean;
  latest_estimator: ReportEstimatorSnapshot | null;
  copied_markdown_count: number;
  has_copied_markdown: boolean;
  cta_clicked_count: number;
  has_cta_clicked: boolean;
  latest_cta_label: string | null;
  total_events: number;
  last_event_at: string | null;
  last_event_type: ReportEventType | null;
}

export interface AuditReportListItem {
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
  engagement: ReportEngagementSummary;
  last_activity_at: string;
  last_activity_label: string;
}

export const REPORT_PUBLIC_ORIGIN = "https://www.hellosteward.agency";

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; badgeClass: string }
> = {
  not_sent: {
    label: "Not sent",
    badgeClass: "border-white/[0.12] bg-white/[0.04] text-[#a09c94]",
  },
  sent: {
    label: "Sent",
    badgeClass: "border-[#e89b3c]/40 bg-[#e89b3c]/15 text-[#e89b3c]",
  },
  replied: {
    label: "Replied",
    badgeClass: "border-sky-400/35 bg-sky-400/10 text-sky-300",
  },
  booked: {
    label: "Booked",
    badgeClass: "border-[#10b981]/40 bg-[#10b981]/15 text-[#10b981]",
  },
  archived: {
    label: "Archived",
    badgeClass: "border-white/[0.1] bg-white/[0.04] text-[#66635c]",
  },
};

export const REPORT_CHANNEL_META: Record<
  ReportChannel,
  { label: string; shortLabel: string }
> = {
  linkedin_dm: { label: "LinkedIn DM", shortLabel: "LINKEDIN DM" },
  email: { label: "Email", shortLabel: "EMAIL" },
  x_dm: { label: "X DM", shortLabel: "X DM" },
  whatsapp: { label: "WhatsApp", shortLabel: "WHATSAPP" },
  other: { label: "Other", shortLabel: "OTHER" },
};

export const REPORT_EVENT_META: Record<
  ReportEventType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  report_opened: {
    label: "Opened report",
    shortLabel: "Opened",
    badgeClass: "border-[#e89b3c]/35 bg-[#e89b3c]/12 text-[#e89b3c]",
  },
  scroll_75: {
    label: "Scrolled 75% of report",
    shortLabel: "75% Read",
    badgeClass: "border-sky-400/35 bg-sky-400/10 text-sky-300",
  },
  calculator_interacted: {
    label: "Interacted with ROI calculator",
    shortLabel: "Calculator",
    badgeClass: "border-[#10b981]/40 bg-[#10b981]/15 text-[#10b981]",
  },
  copied_markdown: {
    label: "Copied markdown summary",
    shortLabel: "Copied MD",
    badgeClass: "border-purple-400/35 bg-purple-400/12 text-purple-300",
  },
  cta_clicked: {
    label: "Clicked CTA",
    shortLabel: "CTA Clicked",
    badgeClass: "border-[#10b981]/45 bg-[#10b981]/15 text-[#10b981]",
  },
};

export function createEmptyEngagement(): ReportEngagementSummary {
  return {
    open_count: 0,
    scroll_75_count: 0,
    has_scroll_75: false,
    calculator_count: 0,
    has_calculator_interacted: false,
    latest_estimator: null,
    copied_markdown_count: 0,
    has_copied_markdown: false,
    cta_clicked_count: 0,
    has_cta_clicked: false,
    latest_cta_label: null,
    total_events: 0,
    last_event_at: null,
    last_event_type: null,
  };
}

export function slugifyReportSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "")
    .slice(0, 120);
}

export function isReportHighIntent(
  engagement: Pick<
    ReportEngagementSummary,
    "has_calculator_interacted" | "has_copied_markdown"
  >
): boolean {
  return Boolean(
    engagement.has_calculator_interacted || engagement.has_copied_markdown
  );
}

export function isReportFollowUpDue(
  report: Pick<AuditReportListItem, "status" | "sent_at" | "created_at">,
  nowMs = Date.now()
): boolean {
  if (report.status !== "sent") return false;
  const referenceIso = report.sent_at ?? report.created_at;
  const refMs = new Date(referenceIso).getTime();
  if (Number.isNaN(refMs)) return false;
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  return nowMs - refMs > threeDaysMs;
}

export function getCurrencySymbol(currency?: string | null): string {
  const raw = (currency ?? "").trim();
  const code = raw.toUpperCase();
  if (!code || code === "USD" || code === "$") return "$";
  if (code === "EUR" || code === "€") return "€";
  if (code === "GBP" || code === "£") return "£";
  if (code === "INR" || code === "₹") return "₹";
  if (code === "AUD") return "A$";
  if (code === "CAD") return "C$";
  if (code === "SEK" || code === "KR") return "kr ";
  return raw.length <= 2 ? raw : `${raw} `;
}

function formatCompactNumber(val: number | string | null | undefined): string | null {
  if (val === null || val === undefined || val === "") return null;
  const n = typeof val === "number" ? val : Number(String(val).replace(/,/g, ""));
  if (Number.isNaN(n)) return String(val);
  if (Math.abs(n) >= 1_000_000) {
    return `${Number((n / 1_000_000).toFixed(1))}M`;
  }
  if (Math.abs(n) >= 10_000) {
    return `${Number((n / 1_000).toFixed(1))}k`;
  }
  return n.toLocaleString("en-US");
}

export function formatEstimatorPill(est: ReportEstimatorSnapshot): string {
  const sym = getCurrencySymbol(est.currency);
  const parts: string[] = [];

  if (est.plan_price !== null && est.plan_price !== undefined && est.plan_price !== "") {
    const p = formatCompactNumber(est.plan_price);
    parts.push(`${sym}${p}/mo`);
  }
  if (est.visitors !== null && est.visitors !== undefined && est.visitors !== "") {
    const v = formatCompactNumber(est.visitors);
    parts.push(`${v} vis`);
  }
  if (est.loss_pct !== null && est.loss_pct !== undefined && est.loss_pct !== "") {
    const raw = String(est.loss_pct).replace(/%$/, "").trim();
    parts.push(`${raw}%`);
  }

  if (parts.length === 0) return "Calculator used";
  return `Est: ${parts.join(" · ")}`;
}

export function formatShortDate(isoDate?: string | null): string {
  if (!isoDate) return "";
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(d);
}

export function toDateInputValue(isoDate?: string | null): string {
  const d = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getReportPublicUrl(slug: string): string {
  return `${REPORT_PUBLIC_ORIGIN}/reports/${slug}`;
}

export function getCalendarEngagementTier(
  report: Pick<AuditReportListItem, "status" | "engagement">
): "emerald" | "amber" | "neutral" {
  if (
    report.status === "replied" ||
    report.status === "booked" ||
    report.engagement.has_calculator_interacted ||
    report.engagement.has_copied_markdown ||
    report.engagement.has_cta_clicked
  ) {
    return "emerald";
  }
  if (report.engagement.open_count > 0 || report.engagement.has_scroll_75) {
    return "amber";
  }
  return "neutral";
}
