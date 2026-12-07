begin;

-- 1. Відсутні індекси на зовнішні ключі та часті фільтри.
create index if not exists idx_workouts_program_id
  on public.workouts (program_id)
  where program_id is not null;

create index if not exists idx_programs_user_created
  on public.programs (user_id, created_at desc);

create index if not exists idx_exercises_user_id
  on public.exercises (user_id)
  where user_id is not null;

-- 2. RPC для останніх підходів кожної вправи (без обрізання на 500 рядків і без залежності від created_at).
create or replace function public.get_latest_exercise_sets()
returns table (
  exercise_id uuid,
  set_number integer,
  weight numeric,
  reps integer,
  rpe numeric,
  duration_s integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with latest_workout_per_exercise as (
    select distinct on (s.exercise_id)
      s.exercise_id,
      w.id as workout_id
    from public.sets s
    join public.workouts w on w.id = s.workout_id
    where w.user_id = (select auth.uid())
      and w.finished_at is not null
      and w.started_at is not null
    order by s.exercise_id, w.started_at desc, w.id desc
  )
  select
    s.exercise_id,
    s.set_number,
    s.weight,
    s.reps,
    s.rpe,
    s.duration_s
  from latest_workout_per_exercise lw
  join public.sets s
    on s.workout_id = lw.workout_id
   and s.exercise_id = lw.exercise_id
  order by s.exercise_id, s.set_number asc;
$$;

-- 3. Актуалізуємо повідомлення помилки після скасування 24-годинного вікна.
create or replace function public.delete_workout_cascade(target_workout_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Not authenticated';
  end if;

  if target_workout_id is null then
    raise exception 'Workout id is required';
  end if;

  delete from public.workouts
  where id = target_workout_id
    and user_id = (select auth.uid());

  get diagnostics deleted_count = row_count;

  if deleted_count = 0 then
    raise exception 'Workout not found';
  end if;

  return true;
end;
$$;

-- 4. Фільтрація за target_exercise_id і finished_at IS NOT NULL у прогресі вправ.
drop function if exists public.get_progress_exercise_progress(timestamptz, text);

create or replace function public.get_progress_exercise_progress(
  period_since timestamptz default null,
  client_timezone text default 'UTC',
  target_exercise_id uuid default null
)
returns public.progress_exercise_progress_entry[]
language sql
stable
security invoker
set search_path = ''
as $$
with filtered_sets as (
  select
    s.exercise_id,
    coalesce(e.name, 'Невідома') as exercise_name,
    e.equipment,
    (w.started_at at time zone client_timezone)::date as local_date,
    s.weight,
    s.reps
  from public.sets s
  join public.workouts w on w.id = s.workout_id
  left join public.exercises e on e.id = s.exercise_id
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and w.started_at is not null
    and s.weight is not null
    and s.reps is not null
    and (target_exercise_id is null or s.exercise_id = target_exercise_id)
    and (period_since is null or w.started_at >= period_since)
),
daily_exercise_stats as (
  select
    fs.exercise_id,
    fs.exercise_name,
    fs.local_date,
    max(fs.weight)::numeric as best_weight,
    round(sum(public.calculate_set_volume(fs.weight, fs.reps, fs.equipment)))::int as total_volume,
    round(
      max(case when fs.reps = 1 then fs.weight else fs.weight * (1 + fs.reps / 30.0) end)::numeric,
      1
    ) as estimated_1rm
  from filtered_sets fs
  group by fs.exercise_id, fs.exercise_name, fs.local_date
),
ranked_exercises as (
  select
    des.exercise_id,
    des.exercise_name,
    count(*)::int as training_days
  from daily_exercise_stats des
  group by des.exercise_id, des.exercise_name
  order by training_days desc, des.exercise_name asc
)
select coalesce(
  array_agg(
    (
      row(
        re.exercise_id,
        re.exercise_name,
        (
          select coalesce(
            array_agg(
              ((des.local_date, des.best_weight, des.total_volume, des.estimated_1rm)::public.progress_exercise_progress_point)
              order by des.local_date asc
            ),
            array[]::public.progress_exercise_progress_point[]
          )
          from daily_exercise_stats des
          where des.exercise_id = re.exercise_id
        )
      )::public.progress_exercise_progress_entry
    )
    order by re.training_days desc, re.exercise_name asc
  ),
  array[]::public.progress_exercise_progress_entry[]
)
from ranked_exercises re;
$$;

-- 5. Оптимізований get_dashboard_data із локальною TZ і предикатом finished_at IS NOT NULL.
-- Видаляємо 0-аргументне перевантаження, щоб уникнути неоднозначності в PostgREST.
drop function if exists public.get_dashboard_data();

create or replace function public.get_dashboard_data(client_timezone text default 'UTC')
returns public.dashboard_data
language sql
stable
security invoker
set search_path = ''
as $$
with bounds as (
  select
    date_trunc('week', timezone(client_timezone, now())) as local_week_start,
    (date_trunc('week', timezone(client_timezone, now())) at time zone client_timezone) as current_week_start_utc,
    ((date_trunc('week', timezone(client_timezone, now())) - interval '7 days') at time zone client_timezone) as prev_week_start_utc
),
week_stats as (
  select
    count(distinct w.id)::int as workouts,
    count(s.id)::int as sets,
    coalesce(sum(public.calculate_set_volume(s.weight, s.reps, e.equipment)), 0)::numeric as volume
  from public.workouts w
  cross join bounds b
  left join public.sets s on s.workout_id = w.id
  left join public.exercises e on e.id = s.exercise_id
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and w.started_at >= b.current_week_start_utc
),
prev_week_stats as (
  select
    count(distinct w.id)::int as workouts,
    count(s.id)::int as sets,
    coalesce(sum(public.calculate_set_volume(s.weight, s.reps, e.equipment)), 0)::numeric as volume
  from public.workouts w
  cross join bounds b
  left join public.sets s on s.workout_id = w.id
  left join public.exercises e on e.id = s.exercise_id
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and w.started_at >= b.prev_week_start_utc
    and w.started_at < b.current_week_start_utc
),
calendar_workouts as (
  select
    w.id,
    w.name,
    w.started_at,
    count(s.id)::int as sets_count
  from public.workouts w
  cross join bounds b
  left join public.sets s on s.workout_id = w.id
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and w.started_at >= b.prev_week_start_utc
  group by w.id
  order by w.started_at desc nulls last
),
profile as (
  select u.name, u.avatar_url
  from public.users u
  where u.id = (select auth.uid())
),
workout_weeks as (
  select distinct date_trunc('week', timezone(client_timezone, w.started_at))::date as week_start
  from public.workouts w
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and w.started_at is not null
),
anchor_week as (
  select case
    when exists (
      select 1
      from workout_weeks ww
      where ww.week_start = b.local_week_start::date
    ) then b.local_week_start::date
    else (b.local_week_start - interval '1 week')::date
  end as week_start
  from bounds b
),
recursive_streak as (
  with recursive streak_chain as (
    select aw.week_start, 1 as streak
    from anchor_week aw
    where exists (
      select 1
      from workout_weeks ww
      where ww.week_start = aw.week_start
    )

    union all

    select (sc.week_start - interval '1 week')::date, sc.streak + 1
    from streak_chain sc
    where exists (
      select 1
      from workout_weeks ww
      where ww.week_start = (sc.week_start - interval '1 week')::date
    )
  )
  select coalesce(max(streak), 0)::int as value
  from streak_chain
)
select (
  row(
    (
      select row(p.avatar_url, p.name)::public.dashboard_profile
      from profile p
    ),
    -- Порожній масив зберігає сумісність композитного типу без зайвого JOIN.
    array[]::public.dashboard_recent_workout[],
    (
      select row(ws.workouts, ws.sets, ws.volume)::public.dashboard_week_stats
      from week_stats ws
    ),
    (
      select row(pws.workouts, pws.sets, pws.volume)::public.dashboard_week_stats
      from prev_week_stats pws
    ),
    (
      select coalesce(
        array_agg(
          ((cw.id, cw.name, cw.started_at, cw.sets_count)::public.dashboard_calendar_workout)
          order by cw.started_at desc nulls last
        ),
        array[]::public.dashboard_calendar_workout[]
      )
      from calendar_workouts cw
    ),
    (select value from recursive_streak)
  )::public.dashboard_data
);
$$;

-- 6. Однопрохідні CTE у get_achievement_metrics (2 скани замість 9) та локальна TZ у get_achievements.
create or replace function public.get_achievement_metrics()
returns public.achievement_metrics
language sql
stable
security invoker
set search_path = ''
as $$
  with finished_workouts as (
    select w.id, w.started_at, w.finished_at
    from public.workouts w
    where w.user_id = (select auth.uid())
      and w.finished_at is not null
  ),
  workout_agg as (
    select
      count(*)::int as total_workouts,
      coalesce(
        sum(
          greatest(extract(epoch from (fw.finished_at - fw.started_at)) / 3600.0, 0)
        ) filter (where fw.started_at is not null),
        0
      )::numeric as total_duration_hours,
      coalesce(
        array_agg(fw.started_at order by fw.started_at desc),
        array[]::timestamptz[]
      ) as workout_dates
    from finished_workouts fw
  ),
  set_agg as (
    select
      count(s.id)::int as total_sets,
      coalesce(sum(s.reps) filter (where s.reps is not null and s.reps > 0), 0)::int as total_reps,
      coalesce(
        sum(public.calculate_set_volume(s.weight, s.reps, e.equipment))
          filter (where s.weight is not null and s.reps is not null),
        0
      )::numeric as total_volume,
      count(distinct s.exercise_id)::int as unique_exercises,
      count(distinct e.muscle_group)::int as distinct_muscle_groups,
      coalesce(
        max(
          case
            when s.weight > 0 and s.reps = 1 then s.weight
            when s.weight > 0 and s.reps > 1 then s.weight * (1.0 + s.reps / 30.0)
          end
        ),
        0
      )::numeric as best_1rm
    from public.sets s
    join finished_workouts fw on fw.id = s.workout_id
    left join public.exercises e on e.id = s.exercise_id
  )
  select (
    row(
      wa.total_workouts,
      sa.total_sets,
      sa.total_reps,
      sa.total_volume,
      sa.unique_exercises,
      sa.distinct_muscle_groups,
      sa.best_1rm,
      wa.total_duration_hours,
      wa.workout_dates
    )::public.achievement_metrics
  )
  from workout_agg wa
  cross join set_agg sa;
$$;

drop function if exists public.get_achievements();

create or replace function public.get_achievements(client_timezone text default 'UTC')
returns table (
  id text,
  family_key text,
  slug text,
  title text,
  description text,
  tier text,
  progress double precision,
  current double precision,
  target integer,
  unlocked boolean,
  unlocked_at timestamptz,
  seen_at timestamptz
)
language sql
volatile
security invoker
set search_path = ''
as $$
  with recursive
  metrics as (
    select (public.get_achievement_metrics()).*
  ),
  workout_weeks as (
    select distinct date_trunc('week', timezone(client_timezone, workout_date))::date as week_start
    from metrics m
    cross join unnest(coalesce(m.workout_dates, array[]::timestamptz[])) as workout_date
    where workout_date is not null
  ),
  reference_week as (
    select case
      when exists (
        select 1
        from workout_weeks
        where week_start = date_trunc('week', timezone(client_timezone, now()))::date
      )
        then date_trunc('week', timezone(client_timezone, now()))::date
      else (date_trunc('week', timezone(client_timezone, now())) - interval '1 week')::date
    end as week_start
  ),
  streak_weeks as (
    select rw.week_start, 1 as streak_count
    from reference_week rw
    where exists (
      select 1
      from workout_weeks ww
      where ww.week_start = rw.week_start
    )

    union all

    select (sw.week_start - interval '1 week')::date, sw.streak_count + 1
    from streak_weeks sw
    where exists (
      select 1
      from workout_weeks ww
      where ww.week_start = (sw.week_start - interval '1 week')::date
    )
  ),
  streak as (
    select coalesce(max(streak_count), 0)::int as total
    from streak_weeks
  ),
  values_map as (
    select 'workouts'::text as metric_key, coalesce(m.total_workouts, 0)::double precision as current
    from metrics m
    union all
    select 'streak', coalesce(s.total, 0)::double precision
    from streak s
    union all
    select 'volume', coalesce(m.total_volume, 0)::double precision
    from metrics m
    union all
    select 'sets', coalesce(m.total_sets, 0)::double precision
    from metrics m
    union all
    select 'exercises', coalesce(m.unique_exercises, 0)::double precision
    from metrics m
    union all
    select '1rm', coalesce(round(m.best_1rm), 0)::double precision
    from metrics m
    union all
    select 'reps', coalesce(m.total_reps, 0)::double precision
    from metrics m
    union all
    select 'duration', coalesce(floor(m.total_duration_hours), 0)::double precision
    from metrics m
    union all
    select 'balance', coalesce(m.distinct_muscle_groups, 0)::double precision
    from metrics m
  ),
  defs as (
    select
      d.id,
      d.family_key,
      f.slug,
      f.title,
      f.sort_order,
      d.metric_key,
      d.description_template,
      d.tier,
      d.target,
      d.tier_order
    from public.achievement_definitions d
    join public.achievement_families f on f.key = d.family_key
    where d.is_active
      and f.is_active
  ),
  resolved as (
    select
      d.id,
      d.family_key,
      d.slug,
      d.title,
      replace(
        d.description_template,
        '{target}',
        case
          when d.target >= 1000 then concat(round(d.target::numeric / 1000, 0)::int, 'k')
          else d.target::text
        end
      ) as description,
      d.tier,
      least(vm.current / nullif(d.target::double precision, 0), 1) as progress,
      vm.current,
      d.target,
      vm.current >= d.target as unlocked,
      d.sort_order,
      d.tier_order
    from defs d
    join values_map vm on vm.metric_key = d.metric_key
  ),
  inserted_states as (
    insert into public.user_achievement_states (user_id, achievement_id)
    select (select auth.uid()), r.id
    from resolved r
    where (select auth.uid()) is not null
      and r.unlocked
    on conflict (user_id, achievement_id) do nothing
    returning achievement_id, unlocked_at, seen_at
  ),
  state_rows as (
    select
      uas.achievement_id,
      uas.unlocked_at,
      uas.seen_at
    from public.user_achievement_states uas
    where uas.user_id = (select auth.uid())

    union all

    select
      inserted_states.achievement_id,
      inserted_states.unlocked_at,
      inserted_states.seen_at
    from inserted_states
  )
  select
    r.id,
    r.family_key,
    r.slug,
    r.title,
    r.description,
    r.tier,
    r.progress,
    r.current,
    r.target,
    r.unlocked,
    state_rows.unlocked_at,
    state_rows.seen_at
  from resolved r
  left join state_rows
    on state_rows.achievement_id = r.id
  order by r.sort_order, r.tier_order;
$$;

-- 7. Фіксуємо search_path на SECURITY DEFINER тригерній функції.
alter function public.handle_new_user() set search_path = '';

-- 8. Оптимізація legacy RLS-політик: (select auth.uid()) + to authenticated.
drop policy if exists "Користувач бачить тільки себе" on public.users;
create policy "Користувач бачить тільки себе" on public.users
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Користувач оновлює тільки себе" on public.users;
create policy "Користувач оновлює тільки себе" on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Користувач бачить свої програми" on public.programs;
create policy "Користувач бачить свої програми" on public.programs
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач створює свої програми" on public.programs;
create policy "Користувач створює свої програми" on public.programs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач оновлює свої програми" on public.programs;
create policy "Користувач оновлює свої програми" on public.programs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач видаляє свої програми" on public.programs;
create policy "Користувач видаляє свої програми" on public.programs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач бачить свої тренування" on public.workouts;
create policy "Користувач бачить свої тренування" on public.workouts
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач створює свої тренування" on public.workouts;
create policy "Користувач створює свої тренування" on public.workouts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Бачити системні + свої вправи" on public.exercises;
create policy "Бачити системні + свої вправи" on public.exercises
  for select to authenticated
  using (user_id is null or (select auth.uid()) = user_id);

drop policy if exists "Створювати свої вправи" on public.exercises;
create policy "Створювати свої вправи" on public.exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id and is_custom = true);

drop policy if exists "Оновлювати свої вправи" on public.exercises;
create policy "Оновлювати свої вправи" on public.exercises
  for update to authenticated
  using ((select auth.uid()) = user_id and is_custom = true)
  with check ((select auth.uid()) = user_id and is_custom = true);

drop policy if exists "Видаляти свої вправи" on public.exercises;
create policy "Видаляти свої вправи" on public.exercises
  for delete to authenticated
  using ((select auth.uid()) = user_id and is_custom = true);

drop policy if exists "Користувач бачить свої підходи" on public.sets;
create policy "Користувач бачить свої підходи" on public.sets
  for select to authenticated
  using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ));

drop policy if exists "Користувач створює підходи у своїх тренуваннях" on public.sets;
create policy "Користувач створює підходи у своїх тренуваннях" on public.sets
  for insert to authenticated
  with check (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ));

drop policy if exists "Користувач оновлює свої підходи" on public.sets;
create policy "Користувач оновлює свої підходи" on public.sets
  for update to authenticated
  using (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workouts w
    where w.id = workout_id and w.user_id = (select auth.uid())
  ));

drop policy if exists "Користувач бачить свої заміри" on public.body_measurements;
create policy "Користувач бачить свої заміри" on public.body_measurements
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач створює свої заміри" on public.body_measurements;
create policy "Користувач створює свої заміри" on public.body_measurements
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач оновлює свої заміри" on public.body_measurements;
create policy "Користувач оновлює свої заміри" on public.body_measurements
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач видаляє свої заміри" on public.body_measurements;
create policy "Користувач видаляє свої заміри" on public.body_measurements
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Бачити свої вподобані" on public.favorite_exercises;
create policy "Бачити свої вподобані" on public.favorite_exercises
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Додавати вподобані" on public.favorite_exercises;
create policy "Додавати вподобані" on public.favorite_exercises
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Видаляти вподобані" on public.favorite_exercises;
create policy "Видаляти вподобані" on public.favorite_exercises
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач бачить свої стани ачівок" on public.user_achievement_states;
create policy "Користувач бачить свої стани ачівок" on public.user_achievement_states
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Користувач створює свої стани ачівок" on public.user_achievement_states;
create policy "Користувач створює свої стани ачівок" on public.user_achievement_states
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач оновлює свої стани ачівок" on public.user_achievement_states;
create policy "Користувач оновлює свої стани ачівок" on public.user_achievement_states
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Користувач завантажує свій аватар" on storage.objects;
create policy "Користувач завантажує свій аватар" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.users where id = (select auth.uid()))
  );

drop policy if exists "Користувач оновлює свій аватар" on storage.objects;
create policy "Користувач оновлює свій аватар" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.users where id = (select auth.uid()))
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.users where id = (select auth.uid()))
  );

drop policy if exists "Користувач видаляє свій аватар" on storage.objects;
create policy "Користувач видаляє свій аватар" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 9. Явні привілеї виконання RPC лише для authenticated.
revoke all on function public.get_latest_exercise_sets() from public, anon;
grant execute on function public.get_latest_exercise_sets() to authenticated;

revoke all on function public.save_workout_with_sets(jsonb) from public, anon;
grant execute on function public.save_workout_with_sets(jsonb) to authenticated;

revoke all on function public.delete_workout_cascade(uuid) from public, anon;
grant execute on function public.delete_workout_cascade(uuid) to authenticated;

revoke all on function public.get_dashboard_data(text) from public, anon;
grant execute on function public.get_dashboard_data(text) to authenticated;

revoke all on function public.get_progress_period_summary(timestamptz) from public, anon;
grant execute on function public.get_progress_period_summary(timestamptz) to authenticated;

revoke all on function public.get_progress_exercise_progress(timestamptz, text, uuid) from public, anon;
grant execute on function public.get_progress_exercise_progress(timestamptz, text, uuid) to authenticated;

revoke all on function public.get_achievement_metrics() from public, anon;
grant execute on function public.get_achievement_metrics() to authenticated;

revoke all on function public.get_achievements(text) from public, anon;
grant execute on function public.get_achievements(text) to authenticated;

revoke all on function public.get_popular_exercises(int) from public, anon;
grant execute on function public.get_popular_exercises(int) to authenticated;

commit;
