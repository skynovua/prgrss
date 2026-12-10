begin;

-- Розширення body_measurements для UI антропометрії: нотатка, часові мітки,
-- унікальний запис на день (один B-tree індекс покриває і unique, і сортування desc) та CHECK-обмеження.
alter table public.body_measurements
  add column if not exists notes text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists idx_body_measurements_user_measured_at
  on public.body_measurements (user_id, measured_at desc);

alter table public.body_measurements
  drop constraint if exists body_measurements_has_value_check,
  drop constraint if exists body_measurements_body_weight_check,
  drop constraint if exists body_measurements_body_fat_check,
  drop constraint if exists body_measurements_chest_check,
  drop constraint if exists body_measurements_waist_check,
  drop constraint if exists body_measurements_hips_check,
  drop constraint if exists body_measurements_arms_check,
  drop constraint if exists body_measurements_legs_check,
  drop constraint if exists body_measurements_notes_length_check;

alter table public.body_measurements
  add constraint body_measurements_has_value_check check (
    body_weight is not null
    or body_fat is not null
    or chest is not null
    or waist is not null
    or hips is not null
    or arms is not null
    or legs is not null
  ),
  add constraint body_measurements_body_weight_check check (
    body_weight is null or (body_weight > 0 and body_weight <= 500)
  ),
  add constraint body_measurements_body_fat_check check (
    body_fat is null or (body_fat >= 1 and body_fat <= 80)
  ),
  add constraint body_measurements_chest_check check (
    chest is null or (chest > 0 and chest <= 300)
  ),
  add constraint body_measurements_waist_check check (
    waist is null or (waist > 0 and waist <= 300)
  ),
  add constraint body_measurements_hips_check check (
    hips is null or (hips > 0 and hips <= 300)
  ),
  add constraint body_measurements_arms_check check (
    arms is null or (arms > 0 and arms <= 300)
  ),
  add constraint body_measurements_legs_check check (
    legs is null or (legs > 0 and legs <= 300)
  ),
  add constraint body_measurements_notes_length_check check (
    notes is null or char_length(notes) <= 300
  );

create or replace function public.set_body_measurements_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_body_measurements_updated_at on public.body_measurements;
create trigger trg_body_measurements_updated_at
  before update on public.body_measurements
  for each row
  execute function public.set_body_measurements_updated_at();

commit;
