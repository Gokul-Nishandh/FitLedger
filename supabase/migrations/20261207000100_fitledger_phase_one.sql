create table public.fitledger_profiles (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_fitness_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_exercise_favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'string'),
  primary key (user_id, entry_id)
);

create table public.fitledger_workout_templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_workout_template_exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'string'),
  template_id text not null,
  foreign key (user_id, template_id) references public.fitledger_workout_templates(user_id, entry_id) on delete cascade,
  primary key (user_id, entry_id)
);
create index on public.fitledger_workout_template_exercises(user_id, template_id, position);

create table public.fitledger_workout_schedules (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'number'),
  template_id text not null,
  foreign key (user_id, template_id) references public.fitledger_workout_templates(user_id, entry_id) on delete cascade,
  primary key (user_id, entry_id)
);
create index on public.fitledger_workout_schedules(user_id, template_id, position);

create table public.fitledger_workout_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create index on public.fitledger_workout_sessions(user_id, activity_date);

create table public.fitledger_workout_exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  session_id text not null,
  foreign key (user_id, session_id) references public.fitledger_workout_sessions(user_id, entry_id) on delete cascade,
  primary key (user_id, entry_id)
);
create index on public.fitledger_workout_exercises(user_id, session_id, position);

create table public.fitledger_exercise_sets (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  workout_exercise_id text not null,
  foreign key (user_id, workout_exercise_id) references public.fitledger_workout_exercises(user_id, entry_id) on delete cascade,
  primary key (user_id, entry_id)
);
create index on public.fitledger_exercise_sets(user_id, workout_exercise_id, position);

create table public.fitledger_cardio_templates (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_cardio_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create index on public.fitledger_cardio_sessions(user_id, activity_date);

create table public.fitledger_body_measurements (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create unique index on public.fitledger_body_measurements(user_id, activity_date);

create table public.fitledger_progress_photos (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create index on public.fitledger_progress_photos(user_id, activity_date);

create table public.fitledger_daily_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'number'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create unique index on public.fitledger_daily_activity(user_id, activity_date);

create table public.fitledger_water_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  activity_date date not null,
  primary key (user_id, entry_id)
);
create index on public.fitledger_water_logs(user_id, activity_date);

create table public.fitledger_user_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 100),
  position integer not null default 0 check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);

create table public.fitledger_revisions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
create unique index on public.fitledger_workout_sessions(user_id) where not (payload ? 'finishedAt');

do $$
declare t text;
begin
  foreach t in array array['fitledger_profiles', 'fitledger_fitness_goals', 'fitledger_exercises', 'fitledger_exercise_favourites', 'fitledger_workout_templates', 'fitledger_workout_template_exercises', 'fitledger_workout_schedules', 'fitledger_workout_sessions', 'fitledger_workout_exercises', 'fitledger_exercise_sets', 'fitledger_cardio_templates', 'fitledger_cardio_sessions', 'fitledger_body_measurements', 'fitledger_progress_photos', 'fitledger_daily_activity', 'fitledger_water_logs', 'fitledger_user_preferences', 'fitledger_revisions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy own_rows on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fitledger-progress', 'fitledger-progress', false, 5242880, array['image/jpeg']);
create policy fitledger_photo_read on storage.objects for select to authenticated
using (bucket_id = 'fitledger-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy fitledger_photo_insert on storage.objects for insert to authenticated
with check (bucket_id = 'fitledger-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy fitledger_photo_delete on storage.objects for delete to authenticated
using (bucket_id = 'fitledger-progress' and (storage.foldername(name))[1] = (select auth.uid())::text);

create function public.fitledger_read() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in to read your ledger'; end if;
  return jsonb_build_object('revision', coalesce((select revision from public.fitledger_revisions where user_id=uid),0),
    'document', jsonb_build_object(
    'profile', (select p.payload || g.payload || u.payload from public.fitledger_profiles p join public.fitledger_fitness_goals g using (user_id) join public.fitledger_user_preferences u using (user_id) where p.user_id=uid),
    'custom', coalesce((select jsonb_agg(payload order by position) from public.fitledger_exercises where user_id = uid), '[]'::jsonb),
    'favourites', coalesce((select jsonb_agg(payload order by position) from public.fitledger_exercise_favourites where user_id = uid), '[]'::jsonb),
    'templates', coalesce((select jsonb_agg((t.payload || jsonb_build_object('exercises', coalesce((select jsonb_agg(payload order by position) from public.fitledger_workout_template_exercises where user_id = uid and template_id = t.entry_id), '[]'::jsonb), 'days', coalesce((select jsonb_agg(payload order by position) from public.fitledger_workout_schedules where user_id = uid and template_id = t.entry_id), '[]'::jsonb))) order by t.position) from public.fitledger_workout_templates t where t.user_id=uid),'[]'::jsonb),
    'workouts', coalesce((select jsonb_agg((w.payload || jsonb_build_object('exercises', coalesce((select jsonb_agg((payload || jsonb_build_object('sets', coalesce((select jsonb_agg(payload order by position) from public.fitledger_exercise_sets where user_id = uid and workout_exercise_id = e.entry_id), '[]'::jsonb))) order by e.position) from public.fitledger_workout_exercises e where e.user_id=uid and e.session_id=w.entry_id),'[]'::jsonb))) order by w.position) from public.fitledger_workout_sessions w where w.user_id=uid and w.payload ? 'finishedAt'),'[]'::jsonb),
    'active', (select (w.payload || jsonb_build_object('exercises', coalesce((select jsonb_agg((payload || jsonb_build_object('sets', coalesce((select jsonb_agg(payload order by position) from public.fitledger_exercise_sets where user_id = uid and workout_exercise_id = e.entry_id), '[]'::jsonb))) order by e.position) from public.fitledger_workout_exercises e where e.user_id=uid and e.session_id=w.entry_id),'[]'::jsonb))) from public.fitledger_workout_sessions w where w.user_id=uid and not (w.payload ? 'finishedAt') limit 1),
    'cardioTemplates', coalesce((select jsonb_agg(payload order by position) from public.fitledger_cardio_templates where user_id = uid), '[]'::jsonb),
    'cardio', coalesce((select jsonb_agg(payload order by position) from public.fitledger_cardio_sessions where user_id = uid), '[]'::jsonb),
    'measurements', coalesce((select jsonb_agg(payload order by position) from public.fitledger_body_measurements where user_id = uid), '[]'::jsonb),
    'photos', coalesce((select jsonb_agg(payload order by position) from public.fitledger_progress_photos where user_id = uid), '[]'::jsonb),
    'steps', coalesce((select jsonb_object_agg(entry_id, payload) from public.fitledger_daily_activity where user_id=uid),'{}'::jsonb),
    'water', coalesce((select jsonb_agg(payload order by position) from public.fitledger_water_logs where user_id = uid), '[]'::jsonb)
  ));
end $$;

create function public.fitledger_write(document jsonb, expected integer) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  current_revision integer;
  d jsonb := document;
  item jsonb;
  row_data jsonb;
begin
  if uid is null then raise exception 'Sign in to save your ledger'; end if;
  if d is null or jsonb_typeof(d) <> 'object' or pg_column_size(d) > 5000000 then
    raise exception 'Invalid ledger document';
  end if;
  insert into public.fitledger_revisions(user_id) values(uid) on conflict do nothing;
  select revision into current_revision from public.fitledger_revisions where user_id=uid for update;
  if current_revision is distinct from expected then
    raise exception 'This ledger changed on another device. Export this device’s entries before resolving the conflict.' using errcode='40001';
  end if;
  delete from public.fitledger_profiles where user_id=uid;
  delete from public.fitledger_fitness_goals where user_id=uid;
  delete from public.fitledger_exercises where user_id=uid;
  delete from public.fitledger_exercise_favourites where user_id=uid;
  delete from public.fitledger_workout_templates where user_id=uid;
  delete from public.fitledger_workout_sessions where user_id=uid;
  delete from public.fitledger_cardio_templates where user_id=uid;
  delete from public.fitledger_cardio_sessions where user_id=uid;
  delete from public.fitledger_body_measurements where user_id=uid;
  delete from public.fitledger_progress_photos where user_id=uid;
  delete from public.fitledger_daily_activity where user_id=uid;
  delete from public.fitledger_water_logs where user_id=uid;
  delete from public.fitledger_user_preferences where user_id=uid;
  if jsonb_typeof(d->'profile') = 'object' then
    insert into public.fitledger_profiles(user_id, entry_id, payload) values (uid, 'profile', (d->'profile') - array['goal','targetWeight','calories','protein','carbs','fat','units','steps','water']);
    insert into public.fitledger_fitness_goals(user_id, entry_id, payload) values (uid, 'profile', (d->'profile') - array['name','age','height','weight','experience','activity','diet','frequency','split','units','steps','water','equation']);
    insert into public.fitledger_user_preferences(user_id, entry_id, payload) values (uid, 'profile', jsonb_build_object('units',d->'profile'->'units','steps',d->'profile'->'steps','water',d->'profile'->'water'));
  end if;
  insert into public.fitledger_exercises(user_id, entry_id, position, payload)
  select uid, j->>'id', (n-1)::integer, j
  from jsonb_array_elements(d->'custom') with ordinality as x(j,n);
  insert into public.fitledger_exercise_favourites(user_id, entry_id, position, payload)
  select uid, j #>> '{}', (n-1)::integer, j
  from jsonb_array_elements(d->'favourites') with ordinality as x(j,n);
  insert into public.fitledger_workout_templates(user_id, entry_id, position, payload)
  select uid, j->>'id', (n-1)::integer, j - array['exercises','days']
  from jsonb_array_elements(d->'templates') with ordinality as x(j,n);
  insert into public.fitledger_cardio_templates(user_id, entry_id, position, payload)
  select uid, j->>'id', (n-1)::integer, j
  from jsonb_array_elements(d->'cardioTemplates') with ordinality as x(j,n);
  insert into public.fitledger_cardio_sessions(user_id, entry_id, position, payload, activity_date)
  select uid, j->>'id', (n-1)::integer, j, (j->>'day')::date
  from jsonb_array_elements(d->'cardio') with ordinality as x(j,n);
  insert into public.fitledger_body_measurements(user_id, entry_id, position, payload, activity_date)
  select uid, j->>'id', (n-1)::integer, j, (j->>'day')::date
  from jsonb_array_elements(d->'measurements') with ordinality as x(j,n);
  insert into public.fitledger_progress_photos(user_id, entry_id, position, payload, activity_date)
  select uid, j->>'id', (n-1)::integer, j, (j->>'day')::date
  from jsonb_array_elements(d->'photos') with ordinality as x(j,n);
  insert into public.fitledger_water_logs(user_id, entry_id, position, payload, activity_date)
  select uid, j->>'id', (n-1)::integer, j, (j->>'day')::date
  from jsonb_array_elements(d->'water') with ordinality as x(j,n);
  insert into public.fitledger_daily_activity(user_id, entry_id, payload, activity_date)
  select uid, key, value, key::date from jsonb_each(d->'steps') where value::integer between 0 and 200000;
  for item in select value from jsonb_array_elements(d->'templates') loop
  insert into public.fitledger_workout_template_exercises(user_id, entry_id, position, payload, template_id)
  select uid, (item->>'id') || ':' || n, (n-1)::integer, j, item->>'id'
  from jsonb_array_elements(item->'exercises') with ordinality as x(j,n);
  insert into public.fitledger_workout_schedules(user_id, entry_id, position, payload, template_id)
  select uid, (item->>'id') || ':' || n, (n-1)::integer, j, item->>'id'
  from jsonb_array_elements(item->'days') with ordinality as x(j,n);
  end loop;
  insert into public.fitledger_workout_sessions(user_id, entry_id, position, payload, activity_date)
  select uid, j->>'id', (n-1)::integer, j - 'exercises', (j->>'day')::date
  from jsonb_array_elements((d->'workouts') || case when jsonb_typeof(d->'active') = 'object' then jsonb_build_array(d->'active') else '[]'::jsonb end) with ordinality as x(j,n);
  for item in select value from jsonb_array_elements((d->'workouts') || case when jsonb_typeof(d->'active')='object' then jsonb_build_array(d->'active') else '[]'::jsonb end) loop
  insert into public.fitledger_workout_exercises(user_id, entry_id, position, payload, session_id)
  select uid, j->>'id', (n-1)::integer, j - 'sets', item->>'id'
  from jsonb_array_elements(item->'exercises') with ordinality as x(j,n);
    for row_data in select value from jsonb_array_elements(item->'exercises') loop
  insert into public.fitledger_exercise_sets(user_id, entry_id, position, payload, workout_exercise_id)
  select uid, j->>'id', (n-1)::integer, j, row_data->>'id'
  from jsonb_array_elements(row_data->'sets') with ordinality as x(j,n);
    end loop;
  end loop;
  update public.fitledger_revisions set revision=current_revision+1, updated_at=now() where user_id=uid;
  return current_revision+1;
end $$;

revoke all on function public.fitledger_read() from public, anon;
revoke all on function public.fitledger_write(jsonb, integer) from public, anon;
grant execute on function public.fitledger_read(), public.fitledger_write(jsonb, integer) to authenticated;
