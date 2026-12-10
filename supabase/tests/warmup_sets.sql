-- Запускати після міграції 00043; усі тестові дані відкочуються.
begin;

create temporary table test_warmup_ctx as
select
  (select id from public.users limit 1) as owner_id,
  gen_random_uuid() as ex_id,
  gen_random_uuid() as workout_id,
  gen_random_uuid() as warmup_only_workout_id;
grant select on test_warmup_ctx to authenticated;

do $$
begin
  if exists (select 1 from test_warmup_ctx where owner_id is null) then
    raise exception 'Для перевірки потрібен хоча б один користувач у public.users';
  end if;
end;
$$;

insert into public.exercises (id, user_id, name, muscle_group, equipment, is_custom, is_active)
select ex_id, owner_id, 'Тестовий жим розминка', 'chest', 'barbell', true, true
from test_warmup_ctx;

select set_config('request.jwt.claim.sub', owner_id::text, true) from test_warmup_ctx;
set local role authenticated;

do $$
declare
  ctx record;
  before_metrics public.achievement_metrics;
  after_metrics public.achievement_metrics;
  saved_flags boolean[];
  latest_pairs text[];
  progress_entries public.progress_exercise_progress_entry[];
begin
  select * into ctx from test_warmup_ctx;
  before_metrics := public.get_achievement_metrics();

  -- 1. save_workout_with_sets зберігає is_warmup (і підставляє false, якщо поле не передано).
  perform *
  from public.save_workout_with_sets(
    jsonb_build_object(
      'workout_id', ctx.workout_id,
      'started_at', now() - interval '2 hours',
      'finished_at', now() - interval '1 hour',
      'name', 'Тест розминки',
      'sets', jsonb_build_array(
        jsonb_build_object('exercise_id', ctx.ex_id, 'set_number', 1, 'weight', 40, 'reps', 10, 'is_warmup', true),
        jsonb_build_object('exercise_id', ctx.ex_id, 'set_number', 2, 'weight', 80, 'reps', 8),
        jsonb_build_object('exercise_id', ctx.ex_id, 'set_number', 3, 'weight', 85, 'reps', 6, 'is_warmup', false)
      )
    )
  );

  select array_agg(is_warmup order by set_number)
  into saved_flags
  from public.sets
  where workout_id = ctx.workout_id;

  if saved_flags is distinct from array[true, false, false] then
    raise exception 'Очікувались прапорці [true, false, false], отримано %', saved_flags;
  end if;

  -- 2. Пізніша сесія лише з розминкою не перебиває робочі підказки.
  perform *
  from public.save_workout_with_sets(
    jsonb_build_object(
      'workout_id', ctx.warmup_only_workout_id,
      'started_at', now() - interval '30 minutes',
      'finished_at', now() - interval '10 minutes',
      'name', 'Легка розминка',
      'sets', jsonb_build_array(
        jsonb_build_object('exercise_id', ctx.ex_id, 'set_number', 1, 'weight', 200, 'reps', 1, 'is_warmup', true)
      )
    )
  );

  select array_agg(set_number || ':' || weight::int order by set_number)
  into latest_pairs
  from public.get_latest_exercise_sets()
  where exercise_id = ctx.ex_id;

  if latest_pairs is distinct from array['1:80', '2:85'] then
    raise exception 'Очікувались робочі підходи [1:80, 2:85], отримано %', latest_pairs;
  end if;

  -- 3. get_progress_exercise_progress ігнорує розминку (навіть із більшою вагою 200 кг).
  progress_entries := public.get_progress_exercise_progress(null, 'Europe/Kyiv', ctx.ex_id);
  if coalesce(array_length(progress_entries, 1), 0) <> 1
     or progress_entries[1].data[1].best_weight <> 85
     or progress_entries[1].data[1].total_volume <> (80 * 8 + 85 * 6) then
    raise exception 'Розминка потрапила у get_progress_exercise_progress: %', progress_entries;
  end if;

  -- 4. get_achievement_metrics додає лише 2 робочі підходи, 14 повторень і 1150 кг, але 2 тренування.
  after_metrics := public.get_achievement_metrics();
  if (after_metrics.total_workouts - before_metrics.total_workouts) <> 2
     or (after_metrics.total_sets - before_metrics.total_sets) <> 2
     or (after_metrics.total_reps - before_metrics.total_reps) <> 14
     or (after_metrics.total_volume - before_metrics.total_volume) <> 1150 then
    raise exception 'Некоректна дельта get_achievement_metrics: before=%, after=%', before_metrics, after_metrics;
  end if;
end;
$$;

reset role;
rollback;
