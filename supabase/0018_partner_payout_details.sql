-- 0018_partner_payout_details.sql — Izzy Partner payout details (2026-12-06).
-- Approved partners add bank details from their dashboard
-- (Dashboard → More → Izzy Partner → Payout details): account
-- holder name, account number, IFSC code, optional bank name and
-- optional UPI id. Details can be added or edited anytime after
-- approval; commission accrues without them, a payout simply
-- cannot be sent until they are filled.
--
-- FILE ONLY in the preview build — NOT applied. Apply separately
-- in Supabase before payout details can save. Until then the app
-- degrades gracefully: the partner dashboard and admin Partners
-- section report payout details as not set up yet, and everything
-- else in the programme (applications, links, tracking, earnings)
-- keeps working on migration 0017 alone.
--
-- Writes stay server-function only: migration 0017 deliberately
-- created no insert/update/delete policies for anon or
-- authenticated on public.partners, and that does not change here.
-- The existing "partners_select_own" policy already lets a partner
-- read their own row, payout columns included.

alter table public.partners
  add column if not exists bank_account_name text,
  add column if not exists bank_account_number text,
  add column if not exists bank_ifsc text,
  add column if not exists bank_name text,
  add column if not exists upi_id text;

comment on column public.partners.bank_account_name is 'Payout account holder name (partner dashboard, migration 0018). Null until the partner adds payout details.';
comment on column public.partners.bank_account_number is 'Payout bank account number, 9-18 digits (validated server-side). Shown masked outside /admin.';
comment on column public.partners.bank_ifsc is 'Payout bank IFSC code, e.g. HDFC0001234 (validated server-side).';
comment on column public.partners.bank_name is 'Optional payout bank name.';
comment on column public.partners.upi_id is 'Optional payout UPI id, e.g. name@okhdfcbank.';
