-- 0021_free_unlimited_uploads.sql — subscription gating
-- (Mukesh, 2026-12-16). NOT APPLIED by the preview build.
-- Apply in Supabase before shipping gating to main, after
-- Mukesh approves: preview and live share one database, so
-- applying this changes live behaviour immediately.
--
-- New model: Free owners upload unlimited dishes/photos; the
-- public page server shows only the first 5 items, and later
-- franchise outlets stay locked until that outlet pays Pro.
-- The old insert cap (5 links for Free) must go, otherwise
-- owners cannot save dish 6 at all. Public visibility is
-- enforced in src/lib/public-page.functions.ts, not by
-- blocking saves. is_pro() is unchanged.

drop trigger if exists links_limit on public.links;
drop function if exists public.enforce_link_limit();
