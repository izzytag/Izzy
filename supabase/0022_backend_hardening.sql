-- 0022 Backend hardening (audit 2026-12-18)
-- NOT APPLIED. File only — apply in Supabase SQL Editor only
-- with Mukesh's approval, after checking for duplicate rows
-- that would block each unique index (queries at the bottom).
--
-- Fixes:
-- 1. One franchise per owner / one franchise per outlet
--    (check-then-insert races created duplicates; an outlet in
--    two franchises also broke public-page outlet lookup).
-- 2. One published row per (outlet, master dish) so concurrent
--    publishes cannot duplicate dishes on the public menu.
-- 3. One partner application per user / WhatsApp number.
-- 4. Anon SELECT on profiles/links lets anyone with the
--    publishable key bypass free-plan gating, locked outlets
--    and suspension via PostgREST directly. Public reads must
--    move to the service-role server function FIRST (code
--    change, separate step), then the revoke at the bottom can
--    be uncommented. Do NOT uncomment until that ships, or
--    every public menu breaks.

create unique index if not exists franchises_owner_unique
  on public.franchises (owner_user_id);

create unique index if not exists franchise_outlets_outlet_unique
  on public.franchise_outlets (outlet_user_id);

create unique index if not exists links_user_franchise_dish_unique
  on public.links (user_id, franchise_dish_id)
  where franchise_dish_id is not null;

create unique index if not exists partners_user_unique
  on public.partners (user_id)
  where user_id is not null;

create unique index if not exists partners_whatsapp_unique
  on public.partners (whatsapp)
  where status in ('pending', 'approved');

-- Duplicate checks to run BEFORE applying (each must return 0 rows):
-- select owner_user_id, count(*) from public.franchises group by 1 having count(*) > 1;
-- select outlet_user_id, count(*) from public.franchise_outlets group by 1 having count(*) > 1;
-- select user_id, franchise_dish_id, count(*) from public.links
--   where franchise_dish_id is not null group by 1, 2 having count(*) > 1;
-- select user_id, count(*) from public.partners where user_id is not null group by 1 having count(*) > 1;
-- select whatsapp, count(*) from public.partners
--   where status in ('pending','approved') group by 1 having count(*) > 1;

-- STEP 2 (separate approval, after public reads move server-side):
-- revoke select on public.profiles from anon;
-- revoke select on public.links from anon;
-- revoke execute on function public.is_pro(uuid) from anon;
