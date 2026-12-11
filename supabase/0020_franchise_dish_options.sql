-- 0020: master-menu dishes carry the same fields as a
-- single-restaurant dish (the "Add Dish" form): several
-- photos, and one option (name + choices + a price per
-- choice). Until this is applied, the code saves dishes
-- without the new fields and says so — see
-- saveFranchiseDish in src/lib/franchise.functions.ts.
alter table public.franchise_dishes
  add column if not exists image_urls text[] not null default '{}',
  add column if not exists option_label text,
  add column if not exists options text[] not null default '{}',
  add column if not exists option_prices text[] not null default '{}';
