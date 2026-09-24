-- Run once in Supabase → SQL Editor. Safe to run more than once.
-- Adds: version history for re-reads, and archive support for saved deals.
alter table public.deals
  add column if not exists versions jsonb default '[]'::jsonb;

alter table public.deals
  add column if not exists archived_at timestamptz;
