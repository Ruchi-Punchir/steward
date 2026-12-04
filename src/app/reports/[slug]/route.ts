import { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface ReportRouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(
  _request: NextRequest,
  context: ReportRouteContext
) {
  const { slug: rawSlug } = await context.params;
  const slug = rawSlug?.trim();

  if (!slug || slug.length > 200) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "private, no-cache",
      },
    });
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "private, no-cache",
      },
    });
  }

  const { data, error } = await supabase
    .from("audit_reports")
    .select("report_html")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data || !data.report_html) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
        "Cache-Control": "private, no-cache",
      },
    });
  }

  return new Response(data.report_html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-cache",
    },
  });
}
