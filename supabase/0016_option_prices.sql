-- 0016_option_prices.sql
-- Per-variation pricing (2026-12-02). Adds ONE column to links:
-- option_prices text[], parallel to options (migration 0011) —
-- option_prices[i] is the price of options[i], stored in the same
-- display format as the base price column ("₹349"), so every
-- existing price parser and formatter keeps working unchanged.
-- Empty / null / shorter than options = that variation uses the
-- base price, exactly as today.
--
-- NOT APPLIED by the preview build. Apply separately in Supabase
-- (SQL editor / migration) before variation prices can save live.
-- Until then the app degrades gracefully: reads fall back to the
-- base price for every variation and saves retry without this
-- column plus an honest toast (see src/lib/option-prices.ts).

alter table public.links
  add column if not exists option_prices text[] not null default '{}';

comment on column public.links.option_prices is 'Price per options[] entry, same index, same format as price (e.g. {"₹249","₹349"} for Half/Full). Missing entry = base price.';
