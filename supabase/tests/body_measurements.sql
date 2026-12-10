-- Запускати після міграції 00042; усі тестові дані відкочуються.
begin;

create temporary table test_body_ctx as
select
  (select id from public.users limit 1) as owner_id,
  gen_random_uuid() as row_id,
  date '2099-01-10' as sample_date,
  date '2099-01-11' as other_date,
  pg_catalog.now() - interval '1 hour' as past_ts;
grant select on test_body_ctx to authenticated;

do $$
begin
  if exists (select 1 from test_body_ctx where owner_id is null) then
    raise exception 'Для перевірки потрібен хоча б один користувач у public.users';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', owner_id::text, true) from test_body_ctx;
set local role authenticated;

do $$
declare
  ctx record;
  refreshed_at timestamptz;
  affected_rows int;
begin
  select * into ctx from test_body_ctx;

  -- 1. Частковий замір із нотаткою на 300 українських символів успішно зберігається.
  insert into public.body_measurements (id, user_id, measured_at, body_weight, notes, created_at, updated_at)
  values (ctx.row_id, ctx.owner_id, ctx.sample_date, 79.45, repeat('а', 300), ctx.past_ts, ctx.past_ts);

  -- 2. Дублікат за тією самою датою заборонений.
  begin
    insert into public.body_measurements (user_id, measured_at, waist)
    values (ctx.owner_id, ctx.sample_date, 83.5);
    raise exception 'Очікувалась помилка unique_violation для дубліката дати';
  exception when unique_violation then
    null;
  end;

  -- 3. Запис без жодного числового показника заборонений.
  begin
    insert into public.body_measurements (user_id, measured_at, notes)
    values (ctx.owner_id, ctx.other_date, 'Тільки нотатка');
    raise exception 'Очікувалась помилка check_violation для порожнього заміру';
  exception when check_violation then
    null;
  end;

  -- 4. Вихід за допустимі межі значень заборонений.
  begin
    insert into public.body_measurements (user_id, measured_at, body_weight)
    values (ctx.owner_id, ctx.other_date, 0);
    raise exception 'Очікувалась помилка check_violation для body_weight = 0';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.body_measurements (user_id, measured_at, body_weight)
    values (ctx.owner_id, ctx.other_date, 500.01);
    raise exception 'Очікувалась помилка check_violation для body_weight = 500.01';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.body_measurements (user_id, measured_at, body_fat)
    values (ctx.owner_id, ctx.other_date, 0.5);
    raise exception 'Очікувалась помилка check_violation для body_fat = 0.5';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.body_measurements (user_id, measured_at, waist)
    values (ctx.owner_id, ctx.other_date, 300.1);
    raise exception 'Очікувалась помилка check_violation для waist = 300.1';
  exception when check_violation then
    null;
  end;

  begin
    insert into public.body_measurements (user_id, measured_at, body_weight, notes)
    values (ctx.owner_id, ctx.other_date, 80, repeat('а', 301));
    raise exception 'Очікувалась помилка check_violation для notes > 300 символів';
  exception when check_violation then
    null;
  end;

  -- 5. Тригер оновлює updated_at при зміні запису.
  update public.body_measurements
  set waist = 83.5, notes = 'Натще'
  where id = ctx.row_id
  returning updated_at into refreshed_at;

  if refreshed_at <= ctx.past_ts then
    raise exception 'updated_at не оновився тригером: % <= %', refreshed_at, ctx.past_ts;
  end if;

  -- 6. Ізоляція чужого користувача через RLS.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  if exists (select 1 from public.body_measurements where id = ctx.row_id) then
    raise exception 'Чужий користувач бачить замір';
  end if;

  update public.body_measurements set body_weight = 60 where id = ctx.row_id;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'Чужий користувач змінив замір';
  end if;

  delete from public.body_measurements where id = ctx.row_id;
  get diagnostics affected_rows = row_count;
  if affected_rows <> 0 then
    raise exception 'Чужий користувач видалив замір';
  end if;
end;
$$;

reset role;
rollback;
