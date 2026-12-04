import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getReportPublicUrl, slugifyReportSlug } from "@/lib/reports/types";

export const dynamic = "force-dynamic";

const publishReportSchema = z.object({
  slug: z.string().trim().min(1, "slug is required").max(160),
  company_name: z.string().trim().min(1, "company_name is required").max(200),
  domain: z.string().trim().min(1, "domain is required").max(255),
  recipient_name: z.string().trim().max(200).optional().nullable(),
  recipient_linkedin: z.string().trim().max(500).optional().nullable(),
  outreach_message: z.string().max(20_000).optional().nullable(),
  report_html: z.string().max(5_000_000).optional().nullable(),
});

function isValidPublishSecret(provided: string | null): boolean {
  const expected = process.env.STEWARD_PUBLISH_SECRET?.trim();
  if (!expected || !provided) return false;

  const providedBuf = Buffer.from(provided.trim(), "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function POST(req: NextRequest) {
  const providedSecret = req.headers.get("x-steward-publish-secret");
  if (!isValidPublishSecret(providedSecret)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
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

  const parsed = publishReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid report payload.",
      },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const normalizedSlug = slugifyReportSlug(input.slug);
  if (!normalizedSlug) {
    return NextResponse.json(
      { ok: false, error: "Invalid slug." },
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

  // Only include publishable content fields in the upsert payload so existing
  // delivery tracking columns (status, sent_via, sent_at, notes) are strictly preserved.
  const upsertPayload: Record<string, unknown> = {
    slug: normalizedSlug,
    company_name: input.company_name,
    domain: input.domain,
  };

  if (input.recipient_name !== undefined) {
    upsertPayload.recipient_name = input.recipient_name || null;
  }
  if (input.recipient_linkedin !== undefined) {
    upsertPayload.recipient_linkedin = input.recipient_linkedin || null;
  }
  if (input.outreach_message !== undefined) {
    upsertPayload.outreach_message = input.outreach_message || null;
  }
  if (input.report_html !== undefined) {
    upsertPayload.report_html = input.report_html || null;
  }

  const { error } = await supabase
    .from("audit_reports")
    .upsert(upsertPayload, { onConflict: "slug" });

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    );
  }

  revalidatePath("/admin/reports");

  return NextResponse.json(
    {
      ok: true,
      url: getReportPublicUrl(normalizedSlug),
    },
    { status: 200 }
  );
}
