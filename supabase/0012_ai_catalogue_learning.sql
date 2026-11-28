-- 0012_ai_catalogue_learning.sql
-- AI catalogue learning loop (preview only).
-- When a seller publishes an AI-drafted product, one row records what
-- the AI suggested vs what the seller finally published. This is the
-- training signal for Phase 2 (per-shop style learning) and, much
-- later, a possible fine-tuned model. No photos are stored here.
--
-- NOT APPLIED by the preview build. Apply separately in Supabase
-- (SQL editor / migration) before feedback can save. Until then the
-- app degrades gracefully: the publish path wraps the insert in
-- try/catch, so a missing table is a silent no-op and publishing is
-- never blocked (see src/components/BulkCatalogue.tsx).

create table if not exists public.ai_catalogue_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ai_name text,
  final_name text,
  ai_description text,
  final_description text,
  ai_category text,
  final_category text,
  created_at timestamptz not null default now()
);

alter table public.ai_catalogue_feedback enable row level security;

-- Sellers can write and read only their own feedback rows.
create policy "ai_catalogue_feedback_insert_own"
  on public.ai_catalogue_feedback
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "ai_catalogue_feedback_select_own"
  on public.ai_catalogue_feedback
  for select
  to authenticated
  using (auth.uid() = user_id);

comment on table public.ai_catalogue_feedback is 'AI catalogue suggestion vs seller-final values, one row per published AI-drafted product. Learning signal only; no photos stored.';
