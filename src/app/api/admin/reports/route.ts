import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  AUDIT_REPORT_LIST_COLUMNS,
  hydrateReportListItem,
  listAuditReportsWithEngagement,
} from "@/lib/reports/queries";
import {
  createEmptyEngagement,
  REPORT_CHANNELS,
  REPORT_STATUSES,
  slugifyReportSlug,
  type ReportChannel,
  type ReportStatus,
} from "@/lib/reports/types";

export const dynamic = "force-dynamic";

const createReportSchema = z.object({
  company_name: z
    .string()
    .trim()
    .min(1, "Company name is required.")
    .max(200),
  domain: z.string().trim().min(1, "Domain is required.").max(255),
  slug: z.string().trim().max(160).optional().or(z.literal("")),
  recipient_name: z.string().trim().max(200).optional().nullable(),
  recipient_linkedin: z.string().trim().max(500).optional().nullable(),
  outreach_message: z.string().max(20_000).optional().nullable(),
  report_html: z.string().max(5_000_000).optional().nullable(),
  status: z.enum(REPORT_STATUSES).optional().default("not_sent"),
  sent_via: z.enum(REPORT_CHANNELS).optional().nullable(),
  sent_at: z.string().trim().optional().nullable(),
  notes: z.string().max(5_000).optional().nullable(),
});

async function resolveUniqueReportSlug(
  baseSlug: string,
  allowAutoSuffix: boolean
): Promise<{ slug: string; collision: boolean }> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return { slug: baseSlug, collision: false };

  let candidate = baseSlug || `report-${Date.now()}`;
  let counter = 2;

  while (true) {
    const { data } = await supabase
      .from("audit_reports")
      .select("id")
      .eq("slug", candidate)
      .limit(1);

    const exists = Boolean(data && data.length > 0);
    if (!exists) {
      return { slug: candidate, collision: false };
    }

    if (!allowAutoSuffix) {
      return { slug: candidate, collision: true };
    }

    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.authorized) {
    return auth.response;
  }

  const { reports, error } = await listAuditReportsWithEngagement();
  if (error) {
    return NextResponse.json(
      { ok: false, error },
      { status: 500 }
    );
  }

  const searchParams = req.nextUrl.searchParams;
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") ?? "all").trim();
  const channelFilter = (searchParams.get("channel") ?? searchParams.get("sent_via") ?? "all").trim();

  const filtered = reports.filter((report) => {
    if (statusFilter !== "all" && report.status !== statusFilter) {
      return false;
    }
    if (channelFilter !== "all") {
      if (channelFilter === "unsent") {
        if (report.sent_via !== null) return false;
      } else if (report.sent_via !== channelFilter) {
        return false;
      }
    }
    if (q) {
      const matchesCompany = report.company_name.toLowerCase().includes(q);
      const matchesDomain = report.domain.toLowerCase().includes(q);
      const matchesRecipient = (report.recipient_name ?? "")
        .toLowerCase()
        .includes(q);
      const matchesSlug = report.slug.toLowerCase().includes(q);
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

  return NextResponse.json(
    { ok: true, reports: filtered, total: reports.length },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.authorized) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = createReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please check report fields.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase service client is not configured." },
      { status: 500 }
    );
  }

  const hasExplicitSlug = Boolean(input.slug && input.slug.trim());
  const baseSlug = slugifyReportSlug(
    hasExplicitSlug ? input.slug! : input.company_name || input.domain
  );

  if (!baseSlug) {
    return NextResponse.json(
      { ok: false, error: "Please provide a valid slug or company name." },
      { status: 400 }
    );
  }

  const slugCheck = await resolveUniqueReportSlug(baseSlug, !hasExplicitSlug);
  if (slugCheck.collision) {
    return NextResponse.json(
      {
        ok: false,
        error: `Slug "${baseSlug}" already exists. Choose a unique slug.`,
      },
      { status: 409 }
    );
  }

  let parsedSentAt: string | null = null;
  if (input.sent_at && input.sent_at.trim()) {
    const dt = new Date(input.sent_at);
    if (Number.isNaN(dt.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Invalid sent date." },
        { status: 400 }
      );
    }
    parsedSentAt = dt.toISOString();
  }

  let finalStatus: ReportStatus = input.status;
  if (finalStatus === "not_sent" && (input.sent_via || parsedSentAt)) {
    finalStatus = "sent";
  }

  const { data, error } = await supabase
    .from("audit_reports")
    .insert({
      slug: slugCheck.slug,
      company_name: input.company_name,
      domain: input.domain,
      recipient_name: input.recipient_name?.trim() || null,
      recipient_linkedin: input.recipient_linkedin?.trim() || null,
      outreach_message: input.outreach_message?.trim() || null,
      report_html: input.report_html || null,
      status: finalStatus,
      sent_via: (input.sent_via ?? null) as ReportChannel | null,
      sent_at: parsedSentAt,
      notes: input.notes?.trim() || null,
    })
    .select(AUDIT_REPORT_LIST_COLUMNS)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: error?.message ?? "Failed to create report." },
      { status: 500 }
    );
  }

  revalidatePath("/admin/reports");

  const report = hydrateReportListItem(
    data as unknown as Parameters<typeof hydrateReportListItem>[0],
    createEmptyEngagement()
  );

  return NextResponse.json({ ok: true, report }, { status: 201 });
}
