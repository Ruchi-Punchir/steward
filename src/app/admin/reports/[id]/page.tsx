import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdminPage } from "@/lib/admin/auth";
import AdminShell from "@/components/admin/AdminShell";
import ReportDetailClient from "@/app/admin/reports/[id]/ReportDetailClient";
import { getAuditReportDetailById } from "@/lib/reports/queries";
import {
  isReportFollowUpDue,
  REPORT_STATUS_META,
} from "@/lib/reports/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AdminReportDetailPageProps {
  params: Promise<{ id: string }>;
}

const uuidSchema = z.string().uuid();

export default async function AdminReportDetailPage({
  params,
}: AdminReportDetailPageProps) {
  const admin = await requireAdminPage();
  const { id } = await params;

  if (!uuidSchema.safeParse(id).success) {
    notFound();
  }

  const { report, events, error } = await getAuditReportDetailById(id);

  if (error || !report) {
    notFound();
  }

  const statusMeta =
    REPORT_STATUS_META[report.status] ?? REPORT_STATUS_META.not_sent;
  const followUpDue = isReportFollowUpDue(report);

  return (
    <AdminShell admin={admin}>
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/admin/reports"
            className="font-mono-label text-[11px] uppercase tracking-[0.16em] text-[#a09c94] transition-colors hover:text-[#e89b3c]"
          >
            ← Back to Reports
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-[#f4f0ea]">
              {report.company_name}
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
            {followUpDue && (
              <span className="inline-flex items-center rounded-full border border-red-500/45 bg-red-500/15 px-2.5 py-0.5 font-mono-label text-[10px] font-semibold uppercase tracking-[0.12em] text-red-300">
                Follow-up due (&gt;3d)
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-xs text-[#a09c94]">
            {report.domain} · /reports/{report.slug}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/reports/${report.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-[#e89b3c] px-3.5 py-2 font-mono-label text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0a0a0d] transition-colors hover:bg-[#f2aa4c]"
          >
            Open Live Report ↗
          </a>
        </div>
      </div>

      <ReportDetailClient initialReport={report} initialEvents={events} />
    </AdminShell>
  );
}
