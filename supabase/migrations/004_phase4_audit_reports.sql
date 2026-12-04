-- =============================================================================
-- STEWARD ADMIN — PHASE 4: PRIVATE AUDIT REPORTS & COOKIELESS EVENT TRACKING
-- Run this migration in the Supabase SQL Editor.
--
-- Security model:
--   Both tables have Row-Level Security (RLS) enabled with ZERO public/anon
--   policies. All reads and writes happen strictly server-side using the
--   Supabase service-role client (which bypasses RLS).
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Private Audit Reports
create table if not exists public.audit_reports (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  company_name text not null,
  domain text not null,
  recipient_name text,
  recipient_linkedin text,
  outreach_message text,
  report_html text,
  status text not null default 'not_sent' check (
    status in ('not_sent', 'sent', 'replied', 'booked', 'archived')
  ),
  sent_via text check (
    sent_via in ('linkedin_dm', 'email', 'x_dm', 'whatsapp', 'other')
    or sent_via is null
  ),
  sent_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_reports_created_at
  on public.audit_reports (created_at desc);

create index if not exists idx_audit_reports_status
  on public.audit_reports (status);

create index if not exists idx_audit_reports_sent_at
  on public.audit_reports (sent_at desc);

alter table public.audit_reports enable row level security;

-- Explicitly ensure anon has no direct table privileges; no anon/public RLS policies exist.
revoke all on public.audit_reports from anon;

-- 2. Cookieless Report Engagement Events (zero PII, zero IP, zero cookies)
create table if not exists public.report_events (
  id uuid primary key default gen_random_uuid(),
  report_slug text not null references public.audit_reports(slug) on delete cascade,
  event_type text not null check (
    event_type in (
      'report_opened',
      'scroll_75',
      'calculator_interacted',
      'copied_markdown',
      'cta_clicked'
    )
  ),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_report_events_slug_created_at
  on public.report_events (report_slug, created_at desc);

alter table public.report_events enable row level security;

-- Explicitly ensure anon has no direct table privileges; no anon/public RLS policies exist.
revoke all on public.report_events from anon;
