import React from "react";
import { requireAdminPage } from "@/lib/admin/auth";
import AdminShell from "@/components/admin/AdminShell";
import AuditReportsClient from "@/components/admin/reports/AuditReportsClient";
import { listAuditReportsWithEngagement } from "@/lib/reports/queries";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AdminReportsPageProps {
  searchParams: Promise<{
    q?: string;
    status?: string;
    channel?: string;
    view?: string;
  }>;
}

export default async function AdminReportsPage({
  searchParams,
}: AdminReportsPageProps) {
  const admin = await requireAdminPage();
  const params = await searchParams;

  const { reports, error } = await listAuditReportsWithEngagement();

  const initialFilters = {
    q: (params.q ?? "").trim(),
    status: (params.status ?? "all").trim() || "all",
    channel: (params.channel ?? "all").trim() || "all",
    view: (params.view === "calendar" ? "calendar" : "list") as
      | "list"
      | "calendar",
  };

  return (
    <AdminShell admin={admin}>
      <AuditReportsClient
        initialReports={reports}
        fetchError={error}
        initialFilters={initialFilters}
      />
    </AdminShell>
  );
}
