create table public.fitledger_coaching_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb
);
create table public.fitledger_sync_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  revision integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
alter table public.fitledger_coaching_settings enable row level security;
alter table public.fitledger_sync_receipts enable row level security;
create policy owner_coaching on public.fitledger_coaching_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_receipts on public.fitledger_sync_receipts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.fitledger_coaching_settings to authenticated;
grant select, insert, delete on public.fitledger_sync_receipts to authenticated;
create index fitledger_sync_receipts_expiry on public.fitledger_sync_receipts(user_id, created_at);

create function public.fitledger_read_v3() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select v.value || jsonb_build_object('document',
    coalesce(v.value->'document', '{}'::jsonb) || jsonb_build_object('coaching',
      coalesce((select payload from public.fitledger_coaching_settings where user_id = (select auth.uid())), '{}'::jsonb)))
  from (select public.fitledger_read_v2() as value) v;
$$;

create function public.fitledger_write_v3(document jsonb, expected integer, request_id uuid) returns integer
language plpgsql security invoker set search_path = '' as $$
declare owner_id uuid := auth.uid(); next_revision integer; extension jsonb := document->'coaching';
begin
  if owner_id is null then raise exception 'Sign in to sync'; end if;
  if request_id is null or coalesce(jsonb_typeof(extension),'null') <> 'object' or octet_length(extension::text) > 1000000 then
    raise exception 'Invalid coaching document' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 73));
  select r.revision into next_revision from public.fitledger_sync_receipts r
    where r.user_id = owner_id and r.request_id = fitledger_write_v3.request_id;
  if found then return next_revision; end if;
  next_revision := public.fitledger_write_v2(document - 'coaching', expected);
  insert into public.fitledger_coaching_settings(user_id,payload) values (owner_id,extension)
    on conflict (user_id) do update set payload = excluded.payload;
  insert into public.fitledger_sync_receipts(user_id,request_id,revision) values(owner_id,request_id,next_revision);
  delete from public.fitledger_sync_receipts where user_id = owner_id and created_at < now() - interval '30 days';
  return next_revision;
end;
$$;

revoke all on function public.fitledger_read_v3(), public.fitledger_write_v3(jsonb, integer, uuid) from public, anon;
grant execute on function public.fitledger_read_v3(), public.fitledger_write_v3(jsonb, integer, uuid) to authenticated;

create table public.fitledger_coach_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_day date not null,
  requests integer not null default 0 check (requests between 0 and 100),
  primary key (user_id, usage_day)
);
alter table public.fitledger_coach_usage enable row level security;
grant select, insert, update, delete on public.fitledger_coach_usage to service_role;

create function public.fitledger_coach_reserve(owner_id uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date; reserved integer;
begin
  delete from public.fitledger_coach_usage where user_id = owner_id and usage_day < today - 7;
  insert into public.fitledger_coach_usage(user_id,usage_day,requests) values(owner_id,today,1)
    on conflict (user_id,usage_day) do update set requests = fitledger_coach_usage.requests + 1
    where fitledger_coach_usage.requests < 12 returning requests into reserved;
  return reserved is not null;
end;
$$;
revoke all on function public.fitledger_coach_reserve(uuid) from public, anon, authenticated;
grant execute on function public.fitledger_coach_reserve(uuid) to service_role;
