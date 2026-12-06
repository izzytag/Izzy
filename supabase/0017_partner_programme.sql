-- 0017_partner_programme.sql — Izzy Partner programme (2026-12-06).
-- Partners onboard shops and restaurants and earn a monthly
-- commission per referred customer who pays for Pro: ₹50/month for
-- that customer's first 24 paid months, then ₹25/month. Commission
-- counts only for months the customer actually paid, and only after
-- the referral passes the genuine-referral gate (paid first month +
-- published shop/menu with a live product + admin approval).
--
-- NOT APPLIED by the preview build. Apply separately in Supabase
-- (SQL editor / migration) before partner applications, attribution
-- and payouts can save live. Until then the app degrades
-- gracefully: the /partners page still renders, but applying,
-- attribution, the partner dashboard and the admin Partners section
-- report the programme as not yet open instead of failing
-- (see src/lib/partners.ts, isMissingPartnerTableError).
--
-- NOTE on profiles.referred_by: that column already exists since
-- migration 0010 as uuid (referrer profile id, shop-to-shop
-- referrals). Partner attribution is a separate relationship
-- (partners are not necessarily Izzy users), so this migration adds
-- profiles.partner_id instead of reusing referred_by.

-- Partner applications and approved partners. user_id links the
-- partner to their Izzy account once known (set by admin at
-- approval, or null for partners without an account yet). code is
-- the personal-link slug (izzytag.shop/join/<code>), generated at
-- approval; null while pending/rejected.
create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references auth.users (id) on delete set null,
  name text not null,
  city text not null,
  whatsapp text not null,
  reach_estimate text,
  code text unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create index if not exists partners_status_created_idx on public.partners (status, created_at);
create index if not exists partners_user_idx on public.partners (user_id);

-- Which partner brought this account. Written server-side only by
-- the attribution server function (service role); the guard below
-- rejects any other writer, exactly like referred_by in 0010.
alter table public.profiles
  add column if not exists partner_id uuid null references public.partners (id) on delete set null;

create index if not exists profiles_partner_idx on public.profiles (partner_id);

-- First Pro activation timestamp. The subscriptions table never
-- stored a start date (only current_period_end + updated_at), so
-- paid-month counting for partner commission needs this anchor.
-- Backfill uses updated_at for currently-active Pro rows — an
-- approximation, labelled as such: commission counting starts at
-- programme launch, it does not reconstruct history before it.
alter table public.subscriptions
  add column if not exists pro_since timestamptz;

update public.subscriptions
  set pro_since = updated_at
  where pro_since is null and plan = 'pro' and status = 'active';

comment on column public.subscriptions.pro_since is 'First Pro activation time (partner commission anchor). Backfilled from updated_at at migration 0017 for then-active rows — approximate.';

-- Admin approval of a partner referral (the genuine-referral gate's
-- third leg). One row per customer: a customer belongs to at most
-- one partner, forever (first touch wins, like 0010 referrals).
create table if not exists public.referral_approvals (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null unique references auth.users (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  approved_at timestamptz not null default now(),
  approved_by text not null
);

create index if not exists referral_approvals_partner_idx on public.referral_approvals (partner_id);

-- Monthly payout ledger. One row per partner per month, written by
-- the admin "mark paid" action AFTER the actual UPI transfer is
-- made manually by the platform owner — this table records that a
-- payout happened, it does not move money.
create table if not exists public.partner_payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners (id) on delete cascade,
  month date not null,
  amount integer not null check (amount >= 0),
  paid_at timestamptz not null default now(),
  unique (partner_id, month)
);

create index if not exists partner_payouts_partner_idx on public.partner_payouts (partner_id, month);

-- RLS: partners may read their own partner row, approvals and
-- payouts. There are deliberately NO insert/update/delete policies
-- for anon or authenticated: every write goes through server
-- functions (public application insert with validation, admin
-- actions behind the ADMIN_EMAILS allowlist, attribution) running
-- as the service role — the same pattern as 0008_admin.sql.
alter table public.partners enable row level security;
alter table public.referral_approvals enable row level security;
alter table public.partner_payouts enable row level security;

create policy "partners_select_own"
  on public.partners
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "referral_approvals_select_own_partner"
  on public.referral_approvals
  for select
  to authenticated
  using (exists (
    select 1 from public.partners p
    where p.id = referral_approvals.partner_id and p.user_id = auth.uid()
  ));

create policy "partner_payouts_select_own_partner"
  on public.partner_payouts
  for select
  to authenticated
  using (exists (
    select 1 from public.partners p
    where p.id = partner_payouts.partner_id and p.user_id = auth.uid()
  ));

-- Extend the 0010 guard: partner_id joins referred_by as a
-- platform-controlled column. The function is replaced wholesale,
-- so the 0010 checks are repeated here verbatim plus the new one;
-- dropping and recreating the trigger keeps exactly one guard
-- trigger on the table.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
as $$
begin
  -- Service role bypass: server-side admin/billing code is the only
  -- legitimate writer of the guarded columns. auth.role() reads the
  -- role from the request JWT; the raw-claims check is a fallback for
  -- PostgREST contexts where auth.role() is unavailable. Outside
  -- PostgREST (psql, migrations) neither is set, so the guards apply.
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if coalesce(current_setting('request.jwt.claims', true), '') <> ''
     and (current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role' then
    return new;
  end if;

  if new.suspended is distinct from old.suspended then
    raise exception 'Only izzy support can change a shop''s suspension status.';
  end if;

  -- NULL -> value is the one-time onboarding claim and stays allowed;
  -- value -> anything else (including NULL) is rejected.
  if old.username is not null and new.username is distinct from old.username then
    raise exception 'Your shop username cannot be changed once it is set.';
  end if;

  -- referred_by is written only by the server-side attribution
  -- function (service role, bypassed above). Any other change —
  -- including setting it for the first time — is rejected.
  if new.referred_by is distinct from old.referred_by then
    raise exception 'Referral attribution is set by izzy, not by the shop owner.';
  end if;

  -- partner_id is written only by the server-side partner
  -- attribution function (service role, bypassed above).
  if new.partner_id is distinct from old.partner_id then
    raise exception 'Partner attribution is set by izzy, not by the shop owner.';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_profile_columns on public.profiles;
create trigger guard_profile_columns
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

comment on table public.partners is 'Izzy Partner programme: applications and approved partners. Commission ₹50/month per referred paying customer for 24 paid months, then ₹25/month. Writes are server-function only.';
comment on column public.profiles.partner_id is 'Partner who brought this account (set server-side at onboarding from the /join/<code> capture). Null = not partner-referred.';
