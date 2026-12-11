-- Meal diary and recipes are independently owned, and the v2 RPC updates the
-- original ledger revision and nutrition rows in a single transaction.
create table public.fitledger_foods (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 160),
  position int not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);
create table public.fitledger_food_favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 160),
  position int not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'string'),
  primary key (user_id, entry_id)
);
create table public.fitledger_recipes (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 160),
  position int not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);
create table public.fitledger_saved_meals (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 160),
  position int not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, entry_id)
);
create table public.fitledger_meal_categories (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null check (length(entry_id) between 1 and 160),
  position int not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'string'),
  primary key (user_id, entry_id)
);
create table public.fitledger_recipe_ingredients (
  user_id uuid not null,
  recipe_id text not null,
  entry_id text not null,
  position integer not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key (user_id, recipe_id, entry_id),
  foreign key (user_id, recipe_id) references public.fitledger_recipes(user_id, entry_id) on delete cascade
);

create table public.fitledger_meals (
  user_id uuid not null references auth.users(id) on delete cascade,
  meal_date date not null,
  category text not null check (length(category) between 1 and 40),
  primary key (user_id, meal_date, category)
);

create table public.fitledger_meal_items (
  user_id uuid not null,
  entry_id text not null check (length(entry_id) between 1 and 100),
  meal_date date not null,
  category text not null,
  position int not null check (position >= 0),
  grams numeric not null check (grams > 0 and grams <= 25000),
  food_snapshot jsonb not null check (jsonb_typeof(food_snapshot) = 'object' and jsonb_typeof(food_snapshot->'per100') = 'object'),
  scan_id text check (length(scan_id) <= 100),
  estimated_grams numeric check (estimated_grams > 0 and estimated_grams <= 25000),
  primary key (user_id, entry_id),
  foreign key (user_id, meal_date, category) references public.fitledger_meals(user_id, meal_date, category) on delete cascade
);
create index on public.fitledger_meal_items(user_id, meal_date, category);

create table public.fitledger_nutrition_targets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fibre_grams numeric check (fibre_grams between 0 and 250)
);

create table public.fitledger_meal_scans (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  mode text not null check (mode in ('photo','voice')),
  status text not null check (status in ('processing','complete','failed')),
  result jsonb,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
create index on public.fitledger_meal_scans(user_id, created_at);

do $$
declare t text;
begin
  foreach t in array array['fitledger_foods','fitledger_food_favourites','fitledger_recipes','fitledger_saved_meals','fitledger_meal_categories','fitledger_recipe_ingredients','fitledger_meals','fitledger_meal_items','fitledger_nutrition_targets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
    execute format('create policy own_records on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

alter table public.fitledger_meal_scans enable row level security;
revoke all on public.fitledger_meal_scans from public, anon, authenticated;

create function public.fitledger_read_v2() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  base jsonb := public.fitledger_read();
begin
  return jsonb_set(base, '{document,nutrition}', jsonb_build_object(
    'foods', coalesce((select jsonb_agg(payload order by position) from public.fitledger_foods where user_id=uid),'[]'::jsonb),
    'favourites', coalesce((select jsonb_agg(payload order by position) from public.fitledger_food_favourites where user_id=uid),'[]'::jsonb),
    'recipes', coalesce((select jsonb_agg(r.payload || jsonb_build_object('ingredients',coalesce((select jsonb_agg(i.payload order by i.position) from public.fitledger_recipe_ingredients i where i.user_id=uid and i.recipe_id=r.entry_id),'[]'::jsonb)) order by r.position) from public.fitledger_recipes r where r.user_id=uid),'[]'::jsonb),
    'savedMeals', coalesce((select jsonb_agg(payload order by position) from public.fitledger_saved_meals where user_id=uid),'[]'::jsonb),
    'categories', coalesce((select jsonb_agg(payload order by position) from public.fitledger_meal_categories where user_id=uid),'[]'::jsonb),
    'entries', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',entry_id,'day',meal_date,'meal',category,'grams',grams,'food',food_snapshot,'scanId',scan_id,'estimatedGrams',estimated_grams)) order by position)
      from public.fitledger_meal_items where user_id=uid),'[]'::jsonb),
    'fibreTarget', (select fibre_grams from public.fitledger_nutrition_targets where user_id=uid)
  ), true);
end $$;

create function public.fitledger_write_v2(document jsonb, expected integer) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  next_revision integer;
  n jsonb := document->'nutrition';
  item jsonb;
begin
  if uid is null then raise exception 'Sign in to save nutrition'; end if;
  if n is null or jsonb_typeof(n) <> 'object' or pg_column_size(document) > 5000000 then
    raise exception 'Invalid nutrition document';
  end if;
  next_revision := public.fitledger_write(document - 'nutrition', expected);
  insert into public.fitledger_nutrition_targets(user_id, fibre_grams) values(uid,(n->>'fibreTarget')::numeric)
  on conflict (user_id) do update set fibre_grams=excluded.fibre_grams;
  insert into public.fitledger_foods(user_id, entry_id, position, payload)
  select uid, j->>'id', (ord-1)::int, j from jsonb_array_elements(n->'foods') with ordinality as x(j,ord)
  on conflict (user_id, entry_id) do update set position=excluded.position,payload=excluded.payload;
  delete from public.fitledger_foods item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'foods') as x(j) where (j->>'id')=item.entry_id);
  insert into public.fitledger_food_favourites(user_id, entry_id, position, payload)
  select uid, j #>> '{}', (ord-1)::int, j from jsonb_array_elements(n->'favourites') with ordinality as x(j,ord)
  on conflict (user_id, entry_id) do update set position=excluded.position,payload=excluded.payload;
  delete from public.fitledger_food_favourites item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'favourites') as x(j) where (j #>> '{}')=item.entry_id);
  insert into public.fitledger_recipes(user_id, entry_id, position, payload)
  select uid, j->>'id', (ord-1)::int, j - 'ingredients' from jsonb_array_elements(n->'recipes') with ordinality as x(j,ord)
  on conflict (user_id, entry_id) do update set position=excluded.position,payload=excluded.payload;
  delete from public.fitledger_recipes item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'recipes') as x(j) where (j->>'id')=item.entry_id);
  insert into public.fitledger_saved_meals(user_id, entry_id, position, payload)
  select uid, j->>'id', (ord-1)::int, j from jsonb_array_elements(n->'savedMeals') with ordinality as x(j,ord)
  on conflict (user_id, entry_id) do update set position=excluded.position,payload=excluded.payload;
  delete from public.fitledger_saved_meals item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'savedMeals') as x(j) where (j->>'id')=item.entry_id);
  insert into public.fitledger_meal_categories(user_id, entry_id, position, payload)
  select uid, j #>> '{}', (ord-1)::int, j from jsonb_array_elements(n->'categories') with ordinality as x(j,ord)
  on conflict (user_id, entry_id) do update set position=excluded.position,payload=excluded.payload;
  delete from public.fitledger_meal_categories item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'categories') as x(j) where (j #>> '{}')=item.entry_id);
  for item in select value from jsonb_array_elements(n->'recipes') loop
    insert into public.fitledger_recipe_ingredients(user_id, recipe_id, entry_id, position, payload)
    select uid,item->>'id',j->>'id',(ord-1)::int,j from jsonb_array_elements(item->'ingredients') with ordinality as x(j,ord)
    on conflict(user_id,recipe_id,entry_id) do update set position=excluded.position,payload=excluded.payload;
    delete from public.fitledger_recipe_ingredients row_item where row_item.user_id=uid and row_item.recipe_id=item->>'id'
      and not exists (select 1 from jsonb_array_elements(item->'ingredients') as x(j) where j->>'id'=row_item.entry_id);
  end loop;
  insert into public.fitledger_meals(user_id,meal_date,category)
  select distinct uid,(j->>'day')::date,j->>'meal' from jsonb_array_elements(n->'entries') as x(j) on conflict do nothing;
  insert into public.fitledger_meal_items(user_id,entry_id,meal_date,category,position,grams,food_snapshot,scan_id,estimated_grams)
  select uid,j->>'id',(j->>'day')::date,j->>'meal',(ord-1)::int,(j->>'grams')::numeric,j->'food',j->>'scanId',(j->>'estimatedGrams')::numeric
    from jsonb_array_elements(n->'entries') with ordinality as x(j,ord)
  on conflict (user_id,entry_id) do update set meal_date=excluded.meal_date,category=excluded.category,position=excluded.position,
    grams=excluded.grams,food_snapshot=excluded.food_snapshot,scan_id=excluded.scan_id,estimated_grams=excluded.estimated_grams;
  delete from public.fitledger_meal_items item where item.user_id=uid and not exists
    (select 1 from jsonb_array_elements(n->'entries') as x(j) where j->>'id'=item.entry_id);
  delete from public.fitledger_meals meal where meal.user_id=uid and not exists
    (select 1 from public.fitledger_meal_items item where item.user_id=uid and item.meal_date=meal.meal_date and item.category=meal.category);
  return next_revision;
end $$;

revoke all on function public.fitledger_read_v2(), public.fitledger_write_v2(jsonb,integer) from public, anon;
grant execute on function public.fitledger_read_v2(), public.fitledger_write_v2(jsonb,integer) to authenticated;

-- Only the authenticated Edge Function service identity may reserve or finalize a
-- request. Logged-in clients can't change limits or cached provider results.
create function public.fitledger_scan_begin(owner uuid, request uuid, scan_mode text, daily_limit integer, retention_days integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare row_data public.fitledger_meal_scans%rowtype;
begin
  if owner is null or daily_limit not between 1 and 1000 or retention_days not between 1 and 90 then raise exception 'Invalid request limits'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  delete from public.fitledger_meal_scans where user_id=owner and created_at<now()-make_interval(days=>retention_days);
  select * into row_data from public.fitledger_meal_scans where user_id=owner and request_id=request;
  if found then
    if row_data.mode <> scan_mode then return jsonb_build_object('status','failed'); end if;
    return jsonb_build_object('status',case when row_data.status='processing' and row_data.created_at<now()-interval '2 minutes' then 'failed' else row_data.status end,'result',row_data.result);
  end if;
  if (select count(*) from public.fitledger_meal_scans where user_id=owner and created_at>=date_trunc('day',now(),'UTC'))>=daily_limit then
    return jsonb_build_object('status','limit');
  end if;
  insert into public.fitledger_meal_scans(user_id,request_id,mode,status) values(owner,request,scan_mode,'processing');
  return jsonb_build_object('status','reserved');
end $$;

create function public.fitledger_scan_finish(owner uuid, request uuid, response jsonb, provider_model text)
returns void language sql security invoker set search_path='' as $$
  update public.fitledger_meal_scans set status=case when response is null then 'failed' else 'complete' end,
    result=response, model=provider_model, updated_at=now() where user_id=owner and request_id=request and status='processing'
$$;
revoke all on function public.fitledger_scan_begin(uuid,uuid,text,integer,integer), public.fitledger_scan_finish(uuid,uuid,jsonb,text) from public, anon, authenticated;
grant select, insert, update, delete on public.fitledger_meal_scans to service_role;
grant execute on function public.fitledger_scan_begin(uuid,uuid,text,integer,integer), public.fitledger_scan_finish(uuid,uuid,jsonb,text) to service_role;
