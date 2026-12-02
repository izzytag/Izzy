-- 0015_shop_type.sql
-- Shop / Menu Card split (onboarding choice, 2026-12-02).
-- Adds ONE text column to profiles: shop_type.
-- 'shop'  = a product shop (today's behaviour, the default).
-- 'menu'  = a restaurant menu card: same link and catalogue,
--           but menu wording in the dashboard, prices shown on
--           items, the saved order (cart) lists items and
--           quantities only (no prices, no total — tax differs
--           per item), and no WhatsApp ordering.
-- Existing sellers read as 'shop' via the default, so nothing
-- changes for them.
--
-- NOT APPLIED by the preview build. Apply separately in
-- Supabase (SQL editor / migration) before the choice can save
-- live. Until then the app degrades gracefully: a missing
-- column reads as 'shop' everywhere, and the dashboard /
-- onboarding saves retry without the field plus an honest
-- toast instead of pretending (see src/lib/shop-type.ts).

alter table public.profiles
  add column if not exists shop_type text not null default 'shop'
  check (shop_type in ('shop', 'menu'));

comment on column public.profiles.shop_type is 'shop = product shop (default); menu = restaurant menu card (saved order without prices, no WhatsApp ordering).';
