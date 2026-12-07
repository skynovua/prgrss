-- Запускати після міграції 00041; усі тестові дані відкочуються.
begin;

create temporary table test_rpc_ctx as
select
  (select id from public.users limit 1) as owner_id,
  gen_random_uuid() as ex_a,
  gen_random_uuid() as ex_b,
  gen_random_uuid() as old_workout_id,
  gen_random_uuid() as latest_workout_id,
  gen_random_uuid() as unfinished_workout_id;
grant select on test_rpc_ctx to authenticated;

do $$
begin
  if exists (select 1 from test_rpc_ctx where owner_id is null) then
    raise exception 'Для перевірки потрібен хоча б один користувач у public.users';
  end if;
end;
$$;

insert into public.exercises (id, user_id, name, equipment, is_custom, is_active)
select ex_a, owner_id, 'Тестовий жим', 'barbell', true, true from test_rpc_ctx
union all
select ex_b, owner_id, 'Тестові гантелі', 'dumbbell', true, true from test_rpc_ctx;

-- Старе тренування, нове тренування і незавершене тренування.
insert into public.workouts (id, user_id, started_at, finished_at, name)
select old_workout_id, owner_id, now() - interval '30 days', now() - interval '30 days' + interval '45 minutes', 'Старе' from test_rpc_ctx
union all
select latest_workout_id, owner_id, now() - interval '2 days', now() - interval '2 days' + interval '50 minutes', 'Нове' from test_rpc_ctx
union all
select unfinished_workout_id, owner_id, now() - interval '1 hour', null, 'Чернетка' from test_rpc_ctx;

insert into public.sets (workout_id, exercise_id, set_number, reps, weight, created_at)
select old_workout_id, ex_a, 1, 10, 50, now() + interval '1 minute' from test_rpc_ctx
union all
select latest_workout_id, ex_a, 1, 8, 80, now() - interval '2 days' from test_rpc_ctx
union all
select latest_workout_id, ex_a, 2, 6, 85, now() - interval '2 days' from test_rpc_ctx
union all
select unfinished_workout_id, ex_a, 1, 12, 999, now() from test_rpc_ctx
union all
select old_workout_id, ex_b, 1, 12, 20, now() - interval '30 days' from test_rpc_ctx;

select set_config('request.jwt.claim.sub', owner_id::text, true) from test_rpc_ctx;
set local role authenticated;

do $$
declare
  ctx record;
  latest_weights numeric[];
  single_progress public.progress_exercise_progress_entry[];
  dash public.dashboard_data;
  err_text text;
begin
  select * into ctx from test_rpc_ctx;

  -- 1. get_latest_exercise_sets ігнорує пізніший created_at старого тренування та незавершені сесії.
  select array_agg(weight order by set_number)
  into latest_weights
  from public.get_latest_exercise_sets()
  where exercise_id = ctx.ex_a;

  if latest_weights is distinct from array[80::numeric, 85::numeric] then
    raise exception 'Очікувались підходи [80, 85], отримано %', latest_weights;
  end if;

  -- 2. get_progress_exercise_progress з target_exercise_id повертає лише одну вправу без незавершеного тренування.
  single_progress := public.get_progress_exercise_progress(null, 'Europe/Kyiv', ctx.ex_a);
  if coalesce(array_length(single_progress, 1), 0) <> 1
     or single_progress[1].exercise_id <> ctx.ex_a
     or coalesce(array_length(single_progress[1].data, 1), 0) <> 2 then
    raise exception 'Некоректний результат get_progress_exercise_progress: %', single_progress;
  end if;

  -- 3. get_dashboard_data приймає client_timezone і повертає порожній recent_workouts.
  dash := public.get_dashboard_data('Europe/Kyiv');
  if coalesce(array_length(dash.recent_workouts, 1), 0) <> 0 then
    raise exception 'recent_workouts має бути порожнім масивом';
  end if;

  -- 4. delete_workout_cascade кидає точну помилку "Workout not found" без згадки про 24 год.
  begin
    perform public.delete_workout_cascade(gen_random_uuid());
    raise exception 'Очікувалась помилка для неіснуючого тренування';
  exception when others then
    err_text := sqlerrm;
    if err_text <> 'Workout not found' then
      raise exception 'Неочікуваний текст помилки: %', err_text;
    end if;
  end;

  -- 5. Ізоляція чужого користувача.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  if exists (select 1 from public.get_latest_exercise_sets() where exercise_id in (ctx.ex_a, ctx.ex_b)) then
    raise exception 'Чужий користувач бачить підходи';
  end if;
end;
$$;

reset role;
rollback;
