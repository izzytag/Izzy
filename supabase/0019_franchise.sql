-- 0019_franchise.sql — Real franchise feature (2026-12-08).
--
-- A head-office owner runs a franchise: one shared menu published
-- to every outlet, one combined bill (₹99/month per outlet).
-- Settled model (2026-12-06): one Izzy account per outlet at
-- ₹99/month Pro; each outlet manager controls their own shop/menu,
-- orders and QR. The head office links outlets by their existing
-- Izzy username — it never impersonates an outlet account.
--
-- Tables:
-- - franchises: the head-office account (owner_user_id) + name/city.
-- - franchise_outlets: linked outlet accounts (outlet_user_id +
--   outlet_username), each a real menu-mode Izzy profile.
-- - franchise_dishes: the master menu (name, price, image, category).
-- - franchise_price_overrides: per-outlet price for a master dish.
-- - franchise_subscriptions: the single combined Razorpay
--   subscription (quantity = outlet count, ₹99 x outlets/month).
-- - links.franchise_dish_id: marks a product row as published from
--   a master dish, so a republish replaces only franchise dishes
--   and never touches an outlet's own dishes.
--
-- NOT APPLIED by the preview build. Apply separately in Supabase
-- (SQL editor / migration) before franchise creation, menu
-- publishing and combined billing can save live. Until then the
-- app degrades gracefully: /dashboard/franchise renders, but
-- creating a franchise, adding outlets, publishing and billing
-- report the feature as not yet open instead of failing
-- (see src/lib/franchise.ts, isMissingFranchiseTableError).
--
-- Billing honesty: the combined subscription is one Razorpay
-- subscription with quantity = outlet count on the existing
-- ₹99/month INR plan (RAZORPAY_PLAN_ID_INR). While it is active,
-- each linked outlet's own subscriptions row is set to Pro with
-- the franchise period end — outlets get unlimited dishes only
-- while the franchise pays. An outlet that already pays Pro
-- individually is NEVER overwritten: the server skips it, so its
-- own subscription keeps working untouched.

create table if not exists public.franchises (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  city text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists franchises_owner_idx on public.franchises (owner_user_id);

create table if not exists public.franchise_outlets (
  id uuid primary key default gen_random_uuid(),
  franchise_id uuid not null references public.franchises (id) on delete cascade,
  outlet_user_id uuid not null references auth.users (id) on delete cascade,
  outlet_username text not null,
  name text not null,
  area text not null default '',
  landmark text not null default '',
  created_at timestamptz not null default now(),
  unique (franchise_id, outlet_user_id),
  unique (franchise_id, outlet_username)
);

create index if not exists franchise_outlets_franchise_idx on public.franchise_outlets (franchise_id);
create index if not exists franchise_outlets_user_idx on public.franchise_outlets (outlet_user_id);

create table if not exists public.franchise_dishes (
  id uuid primary key default gen_random_uuid(),
  franchise_id uuid not null references public.franchises (id) on delete cascade,
  name text not null,
  description text not null default '',
  price text not null,
  image text,
  category text not null default 'Main Course',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists franchise_dishes_franchise_idx on public.franchise_dishes (franchise_id, position);

create table if not exists public.franchise_price_overrides (
  franchise_id uuid not null references public.franchises (id) on delete cascade,
  outlet_user_id uuid not null references auth.users (id) on delete cascade,
  dish_id uuid not null references public.franchise_dishes (id) on delete cascade,
  price text not null,
  updated_at timestamptz not null default now(),
  primary key (franchise_id, outlet_user_id, dish_id)
);

create table if not exists public.franchise_subscriptions (
  id uuid primary key default gen_random_uuid(),
  franchise_id uuid not null unique references public.franchises (id) on delete cascade,
  razorpay_subscription_id text unique,
  status text not null default 'none' check (status in ('none', 'active', 'cancelled')),
  outlet_count integer not null default 0,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mark product rows published from a master dish. Null for an
-- outlet's own dishes, which a franchise republish never touches.
alter table public.links
  add column if not exists franchise_dish_id uuid null references public.franchise_dishes (id) on delete set null;

create index if not exists links_franchise_dish_idx on public.links (franchise_dish_id);

-- RLS: the head-office owner may read their own franchise, its
-- outlets, dishes, overrides and subscription. There are
-- deliberately NO insert/update/delete policies for anon or
-- authenticated: every write goes through server functions
-- (src/lib/franchise.functions.ts) running as the service role —
-- the same pattern as 0017_partner_programme.sql.
alter table public.franchises enable row level security;
alter table public.franchise_outlets enable row level security;
alter table public.franchise_dishes enable row level security;
alter table public.franchise_price_overrides enable row level security;
alter table public.franchise_subscriptions enable row level security;

create policy "franchises_select_own"
  on public.franchises
  for select
  to authenticated
  using (auth.uid() = owner_user_id);

create policy "franchise_outlets_select_own"
  on public.franchise_outlets
  for select
  to authenticated
  using (exists (
    select 1 from public.franchises f
    where f.id = franchise_outlets.franchise_id and f.owner_user_id = auth.uid()
  ));

create policy "franchise_dishes_select_own"
  on public.franchise_dishes
  for select
  to authenticated
  using (exists (
    select 1 from public.franchises f
    where f.id = franchise_dishes.franchise_id and f.owner_user_id = auth.uid()
  ));

create policy "franchise_price_overrides_select_own"
  on public.franchise_price_overrides
  for select
  to authenticated
  using (exists (
    select 1 from public.franchises f
    where f.id = franchise_price_overrides.franchise_id and f.owner_user_id = auth.uid()
  ));

create policy "franchise_subscriptions_select_own"
  on public.franchise_subscriptions
  for select
  to authenticated
  using (exists (
    select 1 from public.franchises f
    where f.id = franchise_subscriptions.franchise_id and f.owner_user_id = auth.uid()
  ));
