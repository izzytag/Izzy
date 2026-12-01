-- 0014_brand_color.sql
-- Custom brand colour (Pro feature, Shop look).
-- Adds ONE nullable text column to profiles: brand_color
-- (#RRGGBB). Null = no custom colour; the shop uses its
-- selected preset theme exactly as today. When a Pro seller
-- picks a colour, the storefront derives its palette from it
-- (buttons, header and highlights in the brand colour, text
-- auto-contrast) — see src/lib/brand-color.ts. Free shops
-- ignore the column even if a value is stored.
--
-- NOT APPLIED by the preview build. Apply separately in
-- Supabase (SQL editor / migration) before custom colour can
-- save live. Until then the app degrades gracefully: a
-- missing column reads as "no custom colour" (preset theme
-- behaviour) and the Shop look save retries without the
-- field plus an honest toast instead of pretending (see
-- src/lib/brand-color.ts).

alter table public.profiles
  add column if not exists brand_color text;

comment on column public.profiles.brand_color is 'Pro custom brand colour (#RRGGBB) or null for the preset theme. The storefront derives its palette from it; free shops ignore it.';
