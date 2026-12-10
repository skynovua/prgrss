begin;

-- Розминкові підходи зберігаються в історії, але не враховуються в об’ємі, робочих підходах, 1ПМ і підказках ваги.
alter table public.sets
  add column if not exists is_warmup boolean not null default false;

-- 1. Збереження is_warmup (старі клієнти без цього поля отримують false).
create or replace function public.save_workout_with_sets(payload jsonb)
returns table (
  workout_id uuid,
  sets_count integer,
  saved_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_workout_id uuid;
  existing_workout public.workouts%rowtype;
  target_started_at timestamptz;
  target_finished_at timestamptz;
  target_name text;
  target_notes text;
  target_program_id uuid;
  normalized_sets jsonb;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if payload is null then
    raise exception 'Payload is required';
  end if;

  target_workout_id := nullif(payload->>'workout_id', '')::uuid;
  target_started_at := nullif(payload->>'started_at', '')::timestamptz;
  target_finished_at := nullif(payload->>'finished_at', '')::timestamptz;
  target_name := nullif(payload->>'name', '');
  target_notes := payload->>'notes';
  target_program_id := nullif(payload->>'program_id', '')::uuid;
  normalized_sets := coalesce(payload->'sets', '[]'::jsonb);

  if jsonb_typeof(normalized_sets) <> 'array' then
    raise exception 'Payload sets must be an array';
  end if;

  if target_workout_id is null then
    insert into public.workouts (
      id,
      started_at,
      finished_at,
      name,
      notes,
      program_id,
      user_id
    )
    values (
      gen_random_uuid(),
      target_started_at,
      target_finished_at,
      target_name,
      target_notes,
      target_program_id,
      auth.uid()
    )
    returning * into existing_workout;

    target_workout_id := existing_workout.id;
  else
    select *
    into existing_workout
    from public.workouts
    where id = target_workout_id
      and user_id = auth.uid()
    for update;

    if not found then
      insert into public.workouts (
        id,
        started_at,
        finished_at,
        name,
        notes,
        program_id,
        user_id
      )
      values (
        target_workout_id,
        target_started_at,
        target_finished_at,
        target_name,
        target_notes,
        target_program_id,
        auth.uid()
      )
      returning * into existing_workout;
    else
      update public.workouts
      set
        started_at = target_started_at,
        finished_at = target_finished_at,
        name = target_name,
        notes = target_notes,
        program_id = target_program_id
      where id = target_workout_id;
    end if;
  end if;

  delete from public.sets as sets_to_delete
  where sets_to_delete.workout_id = target_workout_id;

  workout_id := target_workout_id;
  sets_count := jsonb_array_length(normalized_sets);
  saved_at := now();

  insert into public.sets (
    workout_id,
    exercise_id,
    set_number,
    reps,
    weight,
    rpe,
    duration_s,
    notes,
    is_warmup
  )
  select
    target_workout_id,
    record.exercise_id,
    record.set_number,
    record.reps,
    record.weight,
    record.rpe,
    record.duration_s,
    record.notes,
    coalesce(record.is_warmup, false)
  from jsonb_to_recordset(normalized_sets) as record(
    exercise_id uuid,
    set_number integer,
    reps integer,
    weight numeric,
    rpe numeric,
    duration_s integer,
    notes text,
    is_warmup boolean
  );

  if payload ? 'exercise_order' then
    if jsonb_typeof(payload->'exercise_order') <> 'array' then
      raise exception 'Payload exercise_order must be an array';
    end if;

    update public.workouts
    set exercise_order = array(
      select value::uuid
      from jsonb_array_elements_text(payload->'exercise_order') with ordinality as item(value, position)
      order by position
    )
    where id = target_workout_id and user_id = auth.uid();
  end if;

  return next;
end;
$$;

-- 2. Попередні підходи повертають лише робочі сети, послідовно пронумеровані 1..N.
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
      and not s.is_warmup
    order by s.exercise_id, w.started_at desc, w.id desc
  )
  select
    s.exercise_id,
    row_number() over (partition by s.exercise_id order by s.set_number asc)::integer as set_number,
    s.weight,
    s.reps,
    s.rpe,
    s.duration_s
  from latest_workout_per_exercise lw
  join public.sets s
    on s.workout_id = lw.workout_id
   and s.exercise_id = lw.exercise_id
  where not s.is_warmup
  order by s.exercise_id, s.set_number asc;
$$;

-- 3. Прогрес вправ без розминкових підходів.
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
    and not s.is_warmup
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

-- 4. Підсумок періоду без розминкових підходів у тоннажі та топі вправ.
create or replace function public.get_progress_period_summary(period_since timestamptz default null)
returns public.progress_period_summary
language sql
stable
security invoker
set search_path = ''
as $$
with filtered_workouts as (
  select w.id, w.started_at, w.finished_at
  from public.workouts w
  where w.user_id = (select auth.uid())
    and w.finished_at is not null
    and (period_since is null or w.started_at >= period_since)
),
period_stats as (
  select
    count(*)::int as total_workouts,
    case
      when count(*) filter (
        where fw.started_at is not null
          and fw.finished_at is not null
          and extract(epoch from (fw.finished_at - fw.started_at)) / 60.0 > 0
          and extract(epoch from (fw.finished_at - fw.started_at)) / 60.0 < 600
      ) = 0 then null
      else round(avg(extract(epoch from (fw.finished_at - fw.started_at)) / 60.0) filter (
        where fw.started_at is not null
          and fw.finished_at is not null
          and extract(epoch from (fw.finished_at - fw.started_at)) / 60.0 > 0
          and extract(epoch from (fw.finished_at - fw.started_at)) / 60.0 < 600
      ))::int
    end as avg_duration
  from filtered_workouts fw
),
muscle_tonnage as (
  select
    coalesce(e.muscle_group, 'other') as muscle_group,
    case coalesce(e.muscle_group, 'other')
      when 'chest' then 'Груди'
      when 'back' then 'Спина'
      when 'legs' then 'Ноги'
      when 'shoulders' then 'Плечі'
      when 'arms' then 'Руки'
      when 'core' then 'Кор'
      else coalesce(e.muscle_group, 'other')
    end as label,
    round(sum(public.calculate_set_volume(s.weight, s.reps, e.equipment)))::int as volume
  from filtered_workouts fw
  join public.sets s on s.workout_id = fw.id and not s.is_warmup
  left join public.exercises e on e.id = s.exercise_id
  group by coalesce(e.muscle_group, 'other')
  having sum(public.calculate_set_volume(s.weight, s.reps, e.equipment)) > 0
),
top_exercises as (
  select
    s.exercise_id,
    coalesce(e.name, 'Невідома') as exercise_name,
    round(sum(public.calculate_set_volume(s.weight, s.reps, e.equipment)))::int as volume,
    count(*)::int as sets
  from filtered_workouts fw
  join public.sets s on s.workout_id = fw.id and not s.is_warmup
  left join public.exercises e on e.id = s.exercise_id
  group by s.exercise_id, coalesce(e.name, 'Невідома')
  order by volume desc, sets desc, exercise_name asc
  limit 8
)
select (
  row(
    (
      select row(ps.total_workouts, ps.avg_duration)::public.progress_period_stats
      from period_stats ps
    ),
    (
      select coalesce(
        array_agg(
          ((mt.muscle_group, mt.label, mt.volume)::public.progress_muscle_tonnage)
          order by mt.volume desc, mt.label asc
        ),
        array[]::public.progress_muscle_tonnage[]
      )
      from muscle_tonnage mt
    ),
    (
      select coalesce(
        array_agg(
          ((te.exercise_id, te.exercise_name, te.volume, te.sets)::public.progress_top_exercise)
          order by te.volume desc, te.sets desc, te.exercise_name asc
        ),
        array[]::public.progress_top_exercise[]
      )
      from top_exercises te
    )
  )::public.progress_period_summary
);
$$;

-- 5. Дашборд: тижневі підходи, об’єм та sets_count рахують лише робочі підходи.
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
  left join public.sets s on s.workout_id = w.id and not s.is_warmup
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
  left join public.sets s on s.workout_id = w.id and not s.is_warmup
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
  left join public.sets s on s.workout_id = w.id and not s.is_warmup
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

-- 6. Метрики досягнень: підходи, повторення, об’єм і 1ПМ рахують лише робочі сети.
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
      count(s.id) filter (where not s.is_warmup)::int as total_sets,
      coalesce(sum(s.reps) filter (where not s.is_warmup and s.reps is not null and s.reps > 0), 0)::int as total_reps,
      coalesce(
        sum(public.calculate_set_volume(s.weight, s.reps, e.equipment))
          filter (where not s.is_warmup and s.weight is not null and s.reps is not null),
        0
      )::numeric as total_volume,
      count(distinct s.exercise_id)::int as unique_exercises,
      count(distinct e.muscle_group)::int as distinct_muscle_groups,
      coalesce(
        max(
          case
            when not s.is_warmup and s.weight > 0 and s.reps = 1 then s.weight
            when not s.is_warmup and s.weight > 0 and s.reps > 1 then s.weight * (1.0 + s.reps / 30.0)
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

commit;
