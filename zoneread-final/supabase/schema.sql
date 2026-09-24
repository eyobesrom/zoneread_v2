-- ZoneRead — Supabase schema
-- Run this in the Supabase SQL editor (Dashboard -> SQL -> New query).

-- 1) Profiles (one row per auth user) -------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  email text,
  promo_code text,
  created_at timestamptz default now()
);

-- Auto-create a profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- Notification preferences for Deal Monitoring alerts
alter table public.profiles add column if not exists email_alerts boolean default true;
alter table public.profiles add column if not exists sms_alerts  boolean default false;
alter table public.profiles add column if not exists phone       text;

-- Rule-change watch feed (operator-managed; surfaced to members by state)
create table if not exists public.rule_updates (
  id uuid primary key default gen_random_uuid(),
  state text not null,                 -- a state name, or 'All states'
  title text not null,
  detail text,
  effective_date date,
  severity text default 'review',      -- 'major' | 'review'
  created_at timestamptz default now()
);
alter table public.rule_updates enable row level security;
-- Anyone signed in can read the feed; only the service role writes it.
drop policy if exists "rule_updates_read" on public.rule_updates;
create policy "rule_updates_read" on public.rule_updates for select using (true);

insert into public.rule_updates (state, title, detail, effective_date, severity) values
 ('Texas','UIL high-school NIL guidance','High-school NIL remains restricted for UIL member schools. Confirm current UIL rules before any high-school deal.', current_date + 9, 'major'),
 ('All states','Federal NIL standards take effect Aug 1, 2026','New national NIL standards apply across states; disclosure and fair-market-value review tighten. Re-check active deals against the new framework.', date '2026-08-01', 'major'),
 ('California','State disclosure timeline clarified','Guidance clarifies reporting timelines for third-party deals. Verify your reporting deadline with your school or association.', current_date + 40, 'review')
on conflict do nothing;

-- 2) Subscriptions (synced from Stripe via webhook) -----------------------
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text,                       -- active, trialing, past_due, canceled, ...
  price_id text,
  current_period_end timestamptz,
  promo_code text,
  updated_at timestamptz default now()
);

-- 3) Purchase records (legacy one-time scan model — see PRICING-DECISION.md) --
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  kind text,                         -- 'single_scan'
  amount integer,
  promo_code text,
  stripe_session_id text,
  created_at timestamptz default now()
);

-- 4) Saved deals (the Deal File) ------------------------------------------
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  verdict text,
  summary text,
  state text,
  age text,
  result jsonb,
  versions jsonb default '[]'::jsonb,   -- capped history of prior reads, newest first
  archived_at timestamptz,              -- set = hidden from the main list, alerts paused
  -- The full read is computed ONCE, at preview time, and stored here with paid=false.
  -- Payment flips paid=true and reveals the stored result — it does NOT recompute the
  -- scan. This removes a race (webhook vs. redirect) and a double inference charge that
  -- together could take a customer's $50 and show them nothing. hash binds the stored
  -- read to the exact contract so a paid unlock can find it.
  contract_hash text,
  paid boolean not null default false,
  created_at timestamptz default now()
);
create index if not exists deals_user_chash on public.deals (user_id, contract_hash);

-- 5) Promo codes (partner / ambassador attribution) -----------------------
create table if not exists public.promos (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  partner text,
  discount_pct integer default 0,
  commission_pct integer default 0,
  status text default 'active',      -- active | disabled
  stripe_coupon_id text,             -- optional: link to a Stripe coupon for real discounts
  note text,
  created_at timestamptz default now()
);

-- 6) Anonymized scan log (benchmark intelligence) -------------------------
create table if not exists public.scans (
  id uuid primary key default gen_random_uuid(),
  state text,
  age text,
  verdict text,
  flag_count integer default 0,
  major_count integer default 0,
  created_at timestamptz default now()
);

-- Row Level Security ------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.purchases enable row level security;
alter table public.deals enable row level security;

create policy "own profile" on public.profiles
  for select using (auth.uid() = id);
create policy "update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "own subscription" on public.subscriptions
  for select using (auth.uid() = user_id);

create policy "own purchases" on public.purchases
  for select using (auth.uid() = user_id);

create policy "own deals" on public.deals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Note: promos and scans are written by the server (service role) and read in
-- the admin console via the service role, so they intentionally have no public
-- RLS policies. The Stripe webhook uses the service role key and bypasses RLS.

-- Seed one example promo code so the admin Partners view isn't empty:
insert into public.promos (code, partner, discount_pct, commission_pct, status, note)
values ('COACHWILLIAMS', 'Coach Williams — O-Line Academy', 10, 20, 'active', 'Founding ambassador.')
on conflict (code) do nothing;

-- Scan entitlements: bind a purchased credit to the contract it scanned -------
alter table public.purchases add column if not exists contract_hash text;
alter table public.purchases add column if not exists consumed_at timestamptz;
create index if not exists purchases_user_hash on public.purchases (user_id, contract_hash);
create index if not exists purchases_user_open on public.purchases (user_id) where contract_hash is null;

-- Saved deals carry a paid flag + content fingerprint so re-scans are free -----
alter table public.deals add column if not exists contract_hash text;
alter table public.deals add column if not exists contract_fp jsonb;
alter table public.deals add column if not exists paid boolean default false;
create index if not exists deals_user_chash on public.deals (user_id, contract_hash);

-- Subscriber scan allowance: billing period start + fast allowance lookups ----
alter table public.subscriptions add column if not exists current_period_start timestamptz;
alter table public.subscriptions add column if not exists started_at timestamptz;
alter table public.profiles add column if not exists preview_count integer default 0;  -- free value-first previews used  -- vesting clock for the included scan
create index if not exists purchases_allowance on public.purchases (user_id, kind, created_at);


-- Rate limiting (serverless-safe: in-memory counters don't survive across instances).
-- Protects /api/scan, which costs real inference money per call.
create table if not exists public.rate_limits (
  id bigserial primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limits_key_time on public.rate_limits (key, created_at desc);
alter table public.rate_limits enable row level security;
-- No policies: service-role only. Clients must never read or write this table.

-- Housekeeping: old rows are dead weight. Run periodically (pg_cron or the monitoring cron).
-- delete from public.rate_limits where created_at < now() - interval '1 day';

-- Benchmark corpus: the shape of every paid scan, never the identity.
-- Collection starts on day one because this data is perishable — a scan that runs
-- without contributing is a data point destroyed permanently. Display is gated
-- separately on sample size (see lib/benchmark.ts MIN_SAMPLE).
--
-- Deliberately NOT stored: athlete name, school, counterparty name. A table of
-- "which brands write predatory contracts" keyed to named companies is a
-- trade-libel exhibit. The patterns are the product; the names are the liability.
create table if not exists public.deal_shapes (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  sport text,
  level text check (level in ('hs','college')),
  state text,
  deal_type text,
  comp_structure text,
  comp_cents bigint check (comp_cents is null or comp_cents >= 0),
  term_months int check (term_months is null or term_months >= 0),
  clause_patterns text[] not null default '{}'
);
create index if not exists deal_shapes_cohort on public.deal_shapes (sport, level, state, deal_type);
alter table public.deal_shapes enable row level security;
-- No policies: service-role writes only, aggregate reads only. A client must never
-- be able to select rows here — individually they are still someone's deal terms.

-- 10) Chat history (30-day retention) -------------------------------------
-- Keyed by contract_hash so the conversation follows a specific deal. Retention
-- is enforced by self-pruning in the API (messages older than 30 days are deleted
-- whenever the user chats) — no pg_cron/extension required.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  contract_hash text not null,
  role text not null,            -- 'user' | 'assistant'
  content text not null,
  created_at timestamptz default now()
);
create index if not exists chat_user_hash on public.chat_messages (user_id, contract_hash, created_at);
alter table public.chat_messages enable row level security;
create policy "own chat" on public.chat_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
