import React from "react";
import Link from "next/link";
import { requireAdminPage } from "@/lib/admin/auth";
import AdminShell from "@/components/admin/AdminShell";
import NewReportClient from "@/app/admin/reports/new/NewReportClient";

export const dynamic = "force-dynamic";

export default async function AdminNewReportPage() {
  const admin = await requireAdminPage();

  return (
    <AdminShell admin={admin}>
      <div className="border-b border-white/[0.08] pb-5">
        <Link
          href="/admin/reports"
          className="font-mono-label text-[11px] uppercase tracking-[0.16em] text-[#a09c94] transition-colors hover:text-[#e89b3c]"
        >
          ← Back to Reports
        </Link>
        <div className="mt-2">
          <span className="font-mono-label text-[10px] uppercase tracking-[0.2em] text-[#e89b3c]">
            04 / Reports
          </span>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#f4f0ea]">
            Add Audit Report
          </h1>
        </div>
      </div>

      <NewReportClient />
    </AdminShell>
  );
}
