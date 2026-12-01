-- 0013_whatsapp_orders_toggle.sql
-- WhatsApp orders on/off switch (seller dashboard toggle).
-- Adds ONE boolean to profiles: whatsapp_orders_enabled. Default
-- true, so every existing shop keeps taking orders exactly as
-- today. When a seller switches it off, the public shop stays
-- fully visible (photos, prices, category tabs) but ordering is
-- paused: no Order on WhatsApp buttons, no cart, buyers see
-- "Orders are paused right now." The WhatsApp number itself is
-- NOT removed.
--
-- NOT APPLIED by the preview build. Apply separately in Supabase
-- (SQL editor / migration) before the toggle can save live. Until
-- then the app degrades gracefully: a missing column reads as ON
-- (today's behaviour) and the dashboard toggle save fails with an
-- honest toast instead of pretending (see
-- src/lib/whatsapp-orders.ts).

alter table public.profiles
  add column if not exists whatsapp_orders_enabled boolean not null default true;

comment on column public.profiles.whatsapp_orders_enabled is 'Seller switch: true = shop accepts WhatsApp orders (default). False = shop visible but ordering paused; buyers see "Orders are paused right now."';
