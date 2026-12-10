begin;

-- Частковий індекс пришвидшує пошук робочих рекордів і попередніх підходів по вправі.
create index if not exists idx_sets_exercise_working
  on public.sets (exercise_id, workout_id)
  where not is_warmup;

-- 1. Нові особисті рекорди конкретної завершеної сесії відносно попередніх тренувань.
create or replace function public.get_workout_personal_records(target_workout_id uuid)
returns table (
  set_id uuid,
  exercise_id uuid,
  record_type text,
  value numeric,
  previous_value numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with target_workout as (
    select w.id, w.user_id, w.started_at
    from public.workouts w
    where w.id = target_workout_id
      and w.user_id = (select auth.uid())
      and w.finished_at is not null
      and w.started_at is not null
  ),
  current_sets as (
    select
      s.id as set_id,
      s.exercise_id,
      s.set_number,
      s.weight,
      s.reps,
      s.duration_s,
      e.equipment,
      case
        when s.weight > 0 and s.reps > 0 and coalesce(e.equipment, '') <> 'bodyweight' then
          round(
            (case when s.reps = 1 then s.weight else s.weight * (1.0 + s.reps / 30.0) end)::numeric,
            1
          )
      end as estimated_1rm,
      case
        when s.weight > 0 and s.reps > 0 then
          public.calculate_set_volume(s.weight, s.reps, e.equipment)
      end as set_volume
    from target_workout tw
    join public.sets s on s.workout_id = tw.id and not s.is_warmup
    left join public.exercises e on e.id = s.exercise_id
  ),
  target_exercises as (
    select distinct cs.exercise_id
    from current_sets cs
  ),
  prior_bests as (
    select
      s.exercise_id,
      max(s.weight) filter (where s.weight > 0 and s.reps > 0) as max_weight,
      max(
        round(
          (case when s.reps = 1 then s.weight else s.weight * (1.0 + s.reps / 30.0) end)::numeric,
          1
        )
      ) filter (where s.weight > 0 and s.reps > 0 and coalesce(e.equipment, '') <> 'bodyweight') as max_1rm,
      max(public.calculate_set_volume(s.weight, s.reps, e.equipment))
        filter (where s.weight > 0 and s.reps > 0) as max_set_volume,
      max(s.reps) filter (where e.equipment = 'bodyweight' and s.reps > 0)::numeric as max_reps,
      max(s.duration_s) filter (where s.duration_s > 0)::numeric as max_duration
    from target_workout tw
    join target_exercises te on true
    join public.sets s on s.exercise_id = te.exercise_id and not s.is_warmup
    join public.workouts w on w.id = s.workout_id
    left join public.exercises e on e.id = s.exercise_id
    where w.user_id = tw.user_id
      and w.finished_at is not null
      and w.started_at is not null
      and (w.started_at, w.id) < (tw.started_at, tw.id)
    group by s.exercise_id
  ),
  candidates as (
    (
      select distinct on (cs.exercise_id)
        cs.set_id,
        cs.exercise_id,
        'weight'::text as record_type,
        cs.weight::numeric as value,
        pb.max_weight::numeric as previous_value
      from current_sets cs
      join prior_bests pb on pb.exercise_id = cs.exercise_id
      where cs.weight > 0
        and cs.reps > 0
        and pb.max_weight is not null
        and cs.weight > pb.max_weight
      order by cs.exercise_id, cs.weight desc, cs.reps desc, cs.set_number asc, cs.set_id asc
    )
    union all
    (
      select distinct on (cs.exercise_id)
        cs.set_id,
        cs.exercise_id,
        'estimated_1rm'::text as record_type,
        cs.estimated_1rm as value,
        pb.max_1rm as previous_value
      from current_sets cs
      join prior_bests pb on pb.exercise_id = cs.exercise_id
      where cs.estimated_1rm is not null
        and pb.max_1rm is not null
        and cs.estimated_1rm > pb.max_1rm
      order by cs.exercise_id, cs.estimated_1rm desc, cs.weight desc, cs.set_number asc, cs.set_id asc
    )
    union all
    (
      select distinct on (cs.exercise_id)
        cs.set_id,
        cs.exercise_id,
        'set_volume'::text as record_type,
        cs.set_volume as value,
        pb.max_set_volume as previous_value
      from current_sets cs
      join prior_bests pb on pb.exercise_id = cs.exercise_id
      where cs.set_volume is not null
        and pb.max_set_volume is not null
        and cs.set_volume > pb.max_set_volume
      order by cs.exercise_id, cs.set_volume desc, cs.weight desc, cs.set_number asc, cs.set_id asc
    )
    union all
    (
      select distinct on (cs.exercise_id)
        cs.set_id,
        cs.exercise_id,
        'reps'::text as record_type,
        cs.reps::numeric as value,
        pb.max_reps as previous_value
      from current_sets cs
      join prior_bests pb on pb.exercise_id = cs.exercise_id
      where cs.equipment = 'bodyweight'
        and cs.reps > 0
        and pb.max_reps is not null
        and cs.reps > pb.max_reps
      order by cs.exercise_id, cs.reps desc, coalesce(cs.weight, 0) desc, cs.set_number asc, cs.set_id asc
    )
    union all
    (
      select distinct on (cs.exercise_id)
        cs.set_id,
        cs.exercise_id,
        'duration'::text as record_type,
        cs.duration_s::numeric as value,
        pb.max_duration as previous_value
      from current_sets cs
      join prior_bests pb on pb.exercise_id = cs.exercise_id
      where cs.duration_s > 0
        and pb.max_duration is not null
        and cs.duration_s > pb.max_duration
      order by cs.exercise_id, cs.duration_s desc, cs.set_number asc, cs.set_id asc
    )
  )
  select
    c.set_id,
    c.exercise_id,
    c.record_type,
    c.value,
    c.previous_value
  from candidates c
  order by
    c.exercise_id,
    array_position(array['weight', 'estimated_1rm', 'set_volume', 'reps', 'duration'], c.record_type);
$$;

-- 2. Особисті рекорди вправи за весь час (за нічиєї — дата першого досягнення).
create or replace function public.get_exercise_personal_records(
  target_exercise_id uuid,
  client_timezone text default 'UTC'
)
returns table (
  record_type text,
  value numeric,
  weight numeric,
  reps integer,
  duration_s integer,
  achieved_date date,
  workout_id uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  with working_sets as (
    select
      s.id as set_id,
      s.set_number,
      s.weight,
      s.reps,
      s.duration_s,
      e.equipment,
      w.id as workout_id,
      w.started_at,
      (w.started_at at time zone client_timezone)::date as local_date,
      case
        when s.weight > 0 and s.reps > 0 and coalesce(e.equipment, '') <> 'bodyweight' then
          round(
            (case when s.reps = 1 then s.weight else s.weight * (1.0 + s.reps / 30.0) end)::numeric,
            1
          )
      end as estimated_1rm,
      case
        when s.weight > 0 and s.reps > 0 then
          public.calculate_set_volume(s.weight, s.reps, e.equipment)
      end as set_volume
    from public.sets s
    join public.workouts w on w.id = s.workout_id
    left join public.exercises e on e.id = s.exercise_id
    where s.exercise_id = target_exercise_id
      and not s.is_warmup
      and w.user_id = (select auth.uid())
      and w.finished_at is not null
      and w.started_at is not null
  ),
  records as (
    (
      select
        'weight'::text as record_type,
        ws.weight::numeric as value,
        ws.weight,
        ws.reps,
        ws.duration_s,
        ws.local_date as achieved_date,
        ws.workout_id
      from working_sets ws
      where ws.weight > 0 and ws.reps > 0
      order by ws.weight desc, ws.started_at asc, ws.workout_id asc, ws.reps desc, ws.set_number asc, ws.set_id asc
      limit 1
    )
    union all
    (
      select
        'estimated_1rm'::text as record_type,
        ws.estimated_1rm as value,
        ws.weight,
        ws.reps,
        ws.duration_s,
        ws.local_date as achieved_date,
        ws.workout_id
      from working_sets ws
      where ws.estimated_1rm is not null
      order by ws.estimated_1rm desc, ws.started_at asc, ws.workout_id asc, ws.weight desc, ws.set_number asc, ws.set_id asc
      limit 1
    )
    union all
    (
      select
        'set_volume'::text as record_type,
        ws.set_volume as value,
        ws.weight,
        ws.reps,
        ws.duration_s,
        ws.local_date as achieved_date,
        ws.workout_id
      from working_sets ws
      where ws.set_volume is not null
      order by ws.set_volume desc, ws.started_at asc, ws.workout_id asc, ws.weight desc, ws.set_number asc, ws.set_id asc
      limit 1
    )
    union all
    (
      select
        'reps'::text as record_type,
        ws.reps::numeric as value,
        ws.weight,
        ws.reps,
        ws.duration_s,
        ws.local_date as achieved_date,
        ws.workout_id
      from working_sets ws
      where ws.equipment = 'bodyweight' and ws.reps > 0
      order by ws.reps desc, ws.started_at asc, ws.workout_id asc, coalesce(ws.weight, 0) desc, ws.set_number asc, ws.set_id asc
      limit 1
    )
    union all
    (
      select
        'duration'::text as record_type,
        ws.duration_s::numeric as value,
        ws.weight,
        ws.reps,
        ws.duration_s,
        ws.local_date as achieved_date,
        ws.workout_id
      from working_sets ws
      where ws.duration_s > 0
      order by ws.duration_s desc, ws.started_at asc, ws.workout_id asc, ws.set_number asc, ws.set_id asc
      limit 1
    )
  )
  select
    r.record_type,
    r.value,
    r.weight,
    r.reps,
    r.duration_s,
    r.achieved_date,
    r.workout_id
  from records r
  order by array_position(array['weight', 'estimated_1rm', 'set_volume', 'reps', 'duration'], r.record_type);
$$;

revoke all on function public.get_workout_personal_records(uuid) from public, anon;
grant execute on function public.get_workout_personal_records(uuid) to authenticated;

revoke all on function public.get_exercise_personal_records(uuid, text) from public, anon;
grant execute on function public.get_exercise_personal_records(uuid, text) to authenticated;

commit;
