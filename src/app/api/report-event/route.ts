import { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  REPORT_EVENT_TYPES,
  type ReportEventPayload,
  type ReportEventType,
} from "@/lib/reports/types";

export const dynamic = "force-dynamic";

const ALLOWED_EVENT_SET = new Set<string>(REPORT_EVENT_TYPES);
const ALLOWED_PAYLOAD_KEYS = [
  "device",
  "referrer",
  "plan_price",
  "visitors",
  "loss_pct",
  "currency",
  "cta_label",
  "scope",
] as const;

function silentNoContent(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function sanitizeNonPiiPayload(input: unknown): ReportEventPayload {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  const raw = input as Record<string, unknown>;
  const cleaned: ReportEventPayload = {};

  for (const key of ALLOWED_PAYLOAD_KEYS) {
    const val = raw[key];
    if (val === undefined || val === null) continue;

    if (key === "plan_price" || key === "visitors" || key === "loss_pct") {
      if (typeof val === "number" && Number.isFinite(val)) {
        cleaned[key] = val;
      } else if (typeof val === "string") {
        const trimmed = val.trim().slice(0, 32);
        if (trimmed) cleaned[key] = trimmed;
      }
      continue;
    }

    if (typeof val === "string") {
      const trimmed = val.trim().slice(0, 200);
      if (trimmed) {
        cleaned[key] = trimmed;
      }
    }
  }

  return cleaned;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    const raw = await req.text();
    if (!raw || raw.length > 16_384) {
      return silentNoContent();
    }
    body = JSON.parse(raw);
  } catch {
    return silentNoContent();
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return silentNoContent();
  }

  const record = body as Record<string, unknown>;
  const rawSlug =
    typeof record.slug === "string"
      ? record.slug
      : typeof record.report_slug === "string"
      ? record.report_slug
      : "";
  const slug = rawSlug.trim();
  const rawEventType =
    typeof record.event_type === "string"
      ? record.event_type
      : typeof record.event === "string"
      ? record.event
      : "";
  const eventType = rawEventType.trim();

  if (!slug || slug.length > 200 || !ALLOWED_EVENT_SET.has(eventType)) {
    return silentNoContent();
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return silentNoContent();
  }

  // Verify slug exists in audit_reports before inserting so bots cannot spam report_events
  const { data: reportRow, error: lookupError } = await supabase
    .from("audit_reports")
    .select("slug")
    .eq("slug", slug)
    .maybeSingle();

  if (lookupError || !reportRow) {
    return silentNoContent();
  }

  const safePayload = sanitizeNonPiiPayload(record.payload);

  // Zero cookies, zero IP addresses, zero PII stored
  await supabase.from("report_events").insert({
    report_slug: reportRow.slug,
    event_type: eventType as ReportEventType,
    payload: safePayload,
  });

  return silentNoContent();
}
