import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getAuditReportDetailById,
} from "@/lib/reports/queries";
import {
  REPORT_CHANNELS,
  REPORT_STATUSES,
  type ReportStatus,
} from "@/lib/reports/types";

export const dynamic = "force-dynamic";

interface ReportIdRouteContext {
  params: Promise<{ id: string }>;
}

const uuidSchema = z.string().uuid();

const patchReportSchema = z.object({
  company_name: z.string().trim().min(1).max(200).optional(),
  domain: z.string().trim().min(1).max(255).optional(),
  recipient_name: z.string().trim().max(200).optional().nullable(),
  recipient_linkedin: z.string().trim().max(500).optional().nullable(),
  outreach_message: z.string().max(20_000).optional().nullable(),
  status: z.enum(REPORT_STATUSES).optional(),
  sent_via: z.enum(REPORT_CHANNELS).optional().nullable(),
  sent_at: z.string().trim().optional().nullable(),
  notes: z.string().max(5_000).optional().nullable(),
});

export async function GET(
  _req: NextRequest,
  context: ReportIdRouteContext
) {
  const auth = await requireAdminApi();
  if (!auth.authorized) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid report ID." },
      { status: 400 }
    );
  }

  const { report, events, error } = await getAuditReportDetailById(id);
  if (error) {
    return NextResponse.json({ ok: false, error }, { status: 500 });
  }
  if (!report) {
    return NextResponse.json(
      { ok: false, error: "Report not found." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { ok: true, report, events },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(
  req: NextRequest,
  context: ReportIdRouteContext
) {
  const auth = await requireAdminApi();
  if (!auth.authorized) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid report ID." },
      { status: 400 }
    );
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

  const parsed = patchReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid update fields.",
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

  const { data: existing, error: existingErr } = await supabase
    .from("audit_reports")
    .select("id, status")
    .eq("id", id)
    .maybeSingle();

  if (existingErr) {
    return NextResponse.json(
      { ok: false, error: existingErr.message },
      { status: 500 }
    );
  }
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Report not found." },
      { status: 404 }
    );
  }

  const updatePayload: Record<string, unknown> = {};

  if (input.company_name !== undefined) {
    updatePayload.company_name = input.company_name;
  }
  if (input.domain !== undefined) {
    updatePayload.domain = input.domain;
  }
  if (input.recipient_name !== undefined) {
    updatePayload.recipient_name = input.recipient_name || null;
  }
  if (input.recipient_linkedin !== undefined) {
    updatePayload.recipient_linkedin = input.recipient_linkedin || null;
  }
  if (input.outreach_message !== undefined) {
    updatePayload.outreach_message = input.outreach_message || null;
  }
  if (input.notes !== undefined) {
    updatePayload.notes = input.notes?.trim() ? input.notes.trim() : null;
  }
  if (input.sent_via !== undefined) {
    updatePayload.sent_via = input.sent_via;
  }
  if (input.sent_at !== undefined) {
    if (!input.sent_at) {
      updatePayload.sent_at = null;
    } else {
      const dt = new Date(input.sent_at);
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json(
          { ok: false, error: "Invalid sent_at date." },
          { status: 400 }
        );
      }
      updatePayload.sent_at = dt.toISOString();
    }
  }

  if (input.status !== undefined) {
    updatePayload.status = input.status;
  } else if (
    (existing.status as ReportStatus) === "not_sent" &&
    (updatePayload.sent_via || updatePayload.sent_at)
  ) {
    // Automatically set status = 'sent' if currently 'not_sent' when delivery is logged
    updatePayload.status = "sent";
  }

  if (Object.keys(updatePayload).length === 0) {
    const detail = await getAuditReportDetailById(id);
    return NextResponse.json({
      ok: true,
      report: detail.report,
      events: detail.events,
    });
  }

  const { error: updateErr } = await supabase
    .from("audit_reports")
    .update(updatePayload)
    .eq("id", id);

  if (updateErr) {
    return NextResponse.json(
      { ok: false, error: updateErr.message },
      { status: 500 }
    );
  }

  revalidatePath("/admin/reports");
  revalidatePath(`/admin/reports/${id}`);

  const detail = await getAuditReportDetailById(id);
  return NextResponse.json({
    ok: true,
    report: detail.report,
    events: detail.events,
  });
}

export async function DELETE(
  _req: NextRequest,
  context: ReportIdRouteContext
) {
  const auth = await requireAdminApi();
  if (!auth.authorized) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { ok: false, error: "Invalid report ID." },
      { status: 400 }
    );
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Supabase service client is not configured." },
      { status: 500 }
    );
  }

  const { error } = await supabase
    .from("audit_reports")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  revalidatePath("/admin/reports");
  revalidatePath(`/admin/reports/${id}`);

  return NextResponse.json({ ok: true });
}
