-- Запускати після міграції 00044; усі тестові дані відкочуються.
begin;

create temporary table test_pr_ctx as
select
  (select id from public.users limit 1) as owner_id,
  gen_random_uuid() as bench_id,
  gen_random_uuid() as pullup_id,
  gen_random_uuid() as plank_id,
  gen_random_uuid() as w1_id,
  gen_random_uuid() as w2_id,
  gen_random_uuid() as w3_tie_id;
grant select on test_pr_ctx to authenticated;

do $$
begin
  if exists (select 1 from test_pr_ctx where owner_id is null) then
    raise exception 'Для перевірки потрібен хоча б один користувач у public.users';
  end if;
end;
$$;

insert into public.exercises (id, user_id, name, muscle_group, equipment, is_custom, is_active)
select bench_id, owner_id, 'Тестовий PR жим', 'chest', 'barbell', true, true from test_pr_ctx
union all
select pullup_id, owner_id, 'Тестові PR підтягування', 'back', 'bodyweight', true, true from test_pr_ctx
union all
select plank_id, owner_id, 'Тестова PR планка', 'core', 'bodyweight', true, true from test_pr_ctx;

select set_config('request.jwt.claim.sub', owner_id::text, true) from test_pr_ctx;
set local role authenticated;

do $$
declare
  ctx record;
  pr_summary text[];
  all_time_weight_workout uuid;
begin
  select * into ctx from test_pr_ctx;

  -- Перше тренування: базові результати (не повинні давати PR-бейджів).
  perform * from public.save_workout_with_sets(
    jsonb_build_object(
      'workout_id', ctx.w1_id,
      'started_at', now() - interval '10 days',
      'finished_at', now() - interval '10 days' + interval '45 minutes',
      'name', 'База',
      'sets', jsonb_build_array(
        jsonb_build_object('exercise_id', ctx.bench_id, 'set_number', 1, 'weight', 80, 'reps', 5),
        jsonb_build_object('exercise_id', ctx.pullup_id, 'set_number', 1, 'weight', null, 'reps', 10),
        jsonb_build_object('exercise_id', ctx.plank_id, 'set_number', 1, 'duration_s', 60)
      )
    )
  );

  if exists (select 1 from public.get_workout_personal_records(ctx.w1_id)) then
    raise exception 'Перше тренування не повинно генерувати PR';
  end if;

  -- Друге тренування: побиває вагу, 1ПМ, об’єм (лише найкращий підхід 85x6, розминка 200x10 ігнорується), повторення та час.
  perform * from public.save_workout_with_sets(
    jsonb_build_object(
      'workout_id', ctx.w2_id,
      'started_at', now() - interval '3 days',
      'finished_at', now() - interval '3 days' + interval '45 minutes',
      'name', 'Прогрес',
      'sets', jsonb_build_array(
        jsonb_build_object('exercise_id', ctx.bench_id, 'set_number', 1, 'weight', 200, 'reps', 10, 'is_warmup', true),
        jsonb_build_object('exercise_id', ctx.bench_id, 'set_number', 2, 'weight', 82.5, 'reps', 5),
        jsonb_build_object('exercise_id', ctx.bench_id, 'set_number', 3, 'weight', 85, 'reps', 6),
        jsonb_build_object('exercise_id', ctx.pullup_id, 'set_number', 1, 'weight', null, 'reps', 12),
        jsonb_build_object('exercise_id', ctx.plank_id, 'set_number', 1, 'duration_s', 75)
      )
    )
  );

  select array_agg(
    record_type || ':' || trim_scale(value)::text || '>' || trim_scale(previous_value)::text
    order by record_type
  )
  into pr_summary
  from public.get_workout_personal_records(ctx.w2_id);

  if pr_summary is distinct from array[
    'duration:75>60',
    'estimated_1rm:102>93.3',
    'reps:12>10',
    'set_volume:510>400',
    'weight:85>80'
  ] then
    raise exception 'Неочікувані PR для w2: %', pr_summary;
  end if;

  -- Третє тренування: повторення 85x6 (нічия) не є новим PR; all-time лишається за w2.
  perform * from public.save_workout_with_sets(
    jsonb_build_object(
      'workout_id', ctx.w3_tie_id,
      'started_at', now() - interval '1 day',
      'finished_at', now() - interval '1 day' + interval '40 minutes',
      'name', 'Нічия',
      'sets', jsonb_build_array(
        jsonb_build_object('exercise_id', ctx.bench_id, 'set_number', 1, 'weight', 85, 'reps', 6)
      )
    )
  );

  if exists (select 1 from public.get_workout_personal_records(ctx.w3_tie_id)) then
    raise exception 'Повторення рекорду (нічия) не повинно бути PR';
  end if;

  select workout_id
  into all_time_weight_workout
  from public.get_exercise_personal_records(ctx.bench_id, 'Europe/Kyiv')
  where record_type = 'weight';

  if all_time_weight_workout <> ctx.w2_id then
    raise exception 'Очікувалось, що all-time рекорд ваги належить w2, отримано %', all_time_weight_workout;
  end if;

  -- Ізоляція чужого користувача.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  if exists (select 1 from public.get_workout_personal_records(ctx.w2_id))
     or exists (select 1 from public.get_exercise_personal_records(ctx.bench_id, 'Europe/Kyiv')) then
    raise exception 'Чужий користувач бачить PR';
  end if;
end;
$$;

reset role;
rollback;
