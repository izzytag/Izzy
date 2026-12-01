-- 0014_brand_color.sql
-- Custom theme colours (Pro feature, Shop look).
-- Adds ONE nullable text column to profiles: brand_color.
-- The value is JSON with the three colours the seller picks
-- in the "Customize your theme" card:
-- {"bg":"#RRGGBB","btn":"#RRGGBB","text":"#RRGGBB"}.
-- Null = no custom colours; the shop uses its selected
-- preset theme exactly as today. When a Pro seller sets the
-- three colours, the storefront uses them directly
-- (background, buttons, text) and derives the rest with
-- auto-contrast — see src/lib/brand-color.ts. Free shops
-- ignore the column even if a value is stored.
--
-- NOT APPLIED by the preview build. Apply separately in
-- Supabase (SQL editor / migration) before custom colours
-- can save live. Until then the app degrades gracefully: a
-- missing column reads as "no custom colours" (preset theme
-- behaviour) and the Shop look save retries without the
-- field plus an honest toast instead of pretending (see
-- src/lib/brand-color.ts).

alter table public.profiles
  add column if not exists brand_color text;

comment on column public.profiles.brand_color is 'Pro custom theme colours as JSON {"bg","btn","text"} hex values, or null for the preset theme. The storefront derives the rest of its palette from them; free shops ignore it.';
