-- ZoneRead — analytics events
-- Run in Supabase SQL editor. Safe to re-run.
--
-- WHY THIS EXISTS
--   The Founding 25 gate is "do people come back." Nothing in the existing schema
--   can answer that: `deals.created_at` records when someone scanned, not when they
--   returned to look. A Deal File revisit, a deadline check, a second session —
--   all invisible. This table records those.
--
-- PRIVACY POSTURE
--   Events store WHAT happened, never contract content. `props` is for small
--   scalars (counts, verdict, state). Never put clause text, contract text, or
--   anything a family typed into it.

create table if not exists public.events (
  id          bigserial primary key,
  user_id     uuid references auth.users on delete set null,
  anon_id     text,                      -- stable per-browser id for signed-out visitors
  name        text not null,             -- see EVENT VOCABULARY below
  props       jsonb default '{}'::jsonb, -- small scalars only
  path        text,
  created_at  timestamptz default now()
);

create index if not exists events_created      on public.events (created_at desc);
create index if not exists events_user_created on public.events (user_id, created_at desc);
create index if not exists events_name_created on public.events (name, created_at desc);
create index if not exists events_anon         on public.events (anon_id, created_at desc);

-- Day-grain uniqueness helper for retention math (one row per user per day per event)
create index if not exists events_user_day
  on public.events (user_id, (created_at::date));

alter table public.events enable row level security;
-- No client policies on purpose: events are written by the server with the
-- service-role key and read only by the admin console. Nothing reads this
-- from the browser.

-- EVENT VOCABULARY (keep this list short and stable — renaming breaks history)
--   page_view        props: {}                        every page load
--   signup           props: {promo}                   account created
--   scan_started     props: {}                        contract submitted
--   scan_completed   props: {verdict, flags, majors, state}
--   deal_opened      props: {deal_id, age_days}       Deal File / saved deal viewed
--   deal_revisited   props: {deal_id, days_since}     opened on a later day than created
--   chat_sent        props: {}                        question asked about a deal
--   deliverable_view props: {}                        calendar / deliverables viewed
--   alert_click      props: {kind}                    deadline email link followed
--   rescan           props: {mode}                    revision or re-read
