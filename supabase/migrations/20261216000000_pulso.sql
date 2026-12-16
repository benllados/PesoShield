-- Alcanza Pulso: shared research, its cache, and the budget that guards it.
--
-- Nothing here refers to anyone's movements, pensions, bills or homes. Only the
-- site's own server can read or write these tables: row security is on with no
-- policies, and people's sessions are granted nothing.

create table public.pulso_research (
  id uuid primary key default gen_random_uuid(),
  -- Hash of the normalized question, language, country, depth and prompt version.
  cache_key text not null check (char_length(cache_key) = 64),
  question text not null check (char_length(question) between 1 and 300),
  lang text not null check (lang in ('es', 'en')),
  depth text not null check (depth in ('standard', 'deep')),
  country text check (country in ('ar', 'mx', 'br', 'co', 'cl')),
  state text not null default 'pending' check (state in ('pending', 'ready', 'failed')),
  mode text not null default 'live' check (mode in ('live', 'fixture')),
  result jsonb check (result is null or pg_column_size(result) < 100000),
  -- Example research shown to everyone. Set by the site only.
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()
);
create index pulso_research_lookup on public.pulso_research (cache_key, created_at desc);
-- One run at a time for the same question.
create unique index pulso_research_running on public.pulso_research (cache_key) where state = 'pending';

create table public.pulso_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  research_id uuid not null references public.pulso_research (id) on delete cascade,
  asked_at timestamptz not null default now(),
  cached boolean not null default false,
  -- Opened by anyone with the link. Kept per person: several people can ask the
  -- same question, and each opens and closes only their own sharing.
  shared boolean not null default false,
  primary key (user_id, research_id)
);
create index pulso_history_by_research on public.pulso_history (research_id);
create index pulso_history_by_date on public.pulso_history (user_id, asked_at desc);

-- Every paid request. A row is written before the request is sent.
create table public.pulso_usage (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  kind text not null check (kind in ('standard', 'deep', 'shared', 'benchmark')),
  user_id uuid references auth.users (id) on delete set null,
  network text check (char_length(network) <= 64),
  research_id uuid references public.pulso_research (id) on delete set null,
  topic text check (char_length(topic) <= 80),
  estimated numeric(10, 5) not null check (estimated >= 0),
  -- What the provider said it charged.
  actual numeric(10, 5) check (actual >= 0),
  -- reserved: sent or about to be. settled: finished. released: never charged.
  -- A reservation nobody settles keeps counting: better to stop early than overspend.
  state text not null default 'reserved' check (state in ('reserved', 'settled', 'released')),
  ok boolean,
  problem text check (char_length(problem) <= 40),
  latency_ms integer check (latency_ms >= 0)
);
create index pulso_usage_by_month on public.pulso_usage (month, state);
create index pulso_usage_by_user on public.pulso_usage (user_id, month);

create table public.pulso_briefs (
  -- Made from the item itself, so refreshing a topic can't repeat it.
  id text primary key check (char_length(id) between 1 and 64),
  topic text not null check (char_length(topic) <= 80),
  kind text not null check (kind in ('news', 'regulation', 'company')),
  category text not null check (char_length(category) <= 20),
  country text check (country in ('ar', 'mx', 'br', 'co', 'cl')),
  company text check (char_length(company) <= 40),
  date date,
  mode text not null default 'live' check (mode in ('live', 'fixture')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  -- A correction: the row stays so the next update can't bring the mistake back.
  hidden boolean not null default false,
  found_at timestamptz not null default now()
);
create index pulso_briefs_by_date on public.pulso_briefs (kind, date desc nulls last);

create table public.pulso_topics (
  topic text primary key check (char_length(topic) <= 80),
  refreshed_at timestamptz not null default now(),
  found integer not null default 0,
  problem text check (char_length(problem) <= 40)
);

create table public.pulso_reports (
  slug text primary key check (slug ~ '^\d{4}-w\d{2}$'),
  mode text not null default 'live' check (mode in ('live', 'fixture')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 300000),
  created_at timestamptz not null default now()
);

-- Counts of use. `visitor` is a hash that changes every day and can't be turned back.
create table public.pulso_events (
  id bigint generated always as identity primary key,
  day date not null default (now() at time zone 'utc')::date,
  visitor text not null check (char_length(visitor) <= 64),
  signed_in boolean not null default false,
  name text not null check (name in ('view', 'search', 'result', 'source', 'share', 'report')),
  detail text check (char_length(detail) <= 80),
  at timestamptz not null default now()
);
create index pulso_events_by_day on public.pulso_events (day, visitor);

do $$
declare t text;
begin
  foreach t in array array['pulso_research', 'pulso_history', 'pulso_usage', 'pulso_briefs', 'pulso_topics', 'pulso_reports', 'pulso_events']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- Dollars already spent or promised this month. Unsettled rows count at their estimate.
create function public.pulso_spent(p_month text, p_personal boolean default false, p_since timestamptz default null)
  returns numeric language sql stable set search_path = ''
  as $$
    select coalesce(sum(coalesce(actual, estimated)), 0)
    from public.pulso_usage
    where month = p_month and state <> 'released'
      and (not p_personal or kind in ('standard', 'deep'))
      and (p_since is null or at >= p_since)
  $$;

-- The tier in force, or null when personal searches are over for the month.
create function public.pulso_tier(p_month text, p_limits jsonb)
  returns jsonb language sql stable set search_path = ''
  as $$
    select tier from jsonb_array_elements(p_limits -> 'tiers') tier
    where (p_limits ->> 'monthly')::numeric > (p_limits ->> 'sharedReserve')::numeric
      and public.pulso_spent(p_month, true)
          < (tier ->> 'upTo')::numeric * ((p_limits ->> 'monthly')::numeric - (p_limits ->> 'sharedReserve')::numeric)
    order by (tier ->> 'upTo')::numeric
    limit 1
  $$;

-- How many searches of one kind this person has used. The first three that were
-- charged but failed are free; after that they count, or failing on purpose
-- would be a way around the limit.
create function public.pulso_used(p_user uuid, p_month text, p_kind text)
  returns integer language sql stable set search_path = ''
  as $$
    select (count(*) filter (where ok is distinct from false)
      + greatest(0, count(*) filter (where ok = false) - 3))::integer
    from public.pulso_usage
    where user_id = p_user and month = p_month and kind = p_kind and state <> 'released'
  $$;

/*
 * Starts a personal search, or says why not. Everything happens behind one lock,
 * so identical questions share a run and simultaneous ones can't pass the budget.
 * Returns {"state": "cached" | "pending", "id"} at no cost,
 * {"state": "started", "id", "usage"}, or {"state": "refused", "reason"}.
 */
create function public.pulso_begin(
  p_user uuid, p_network text, p_key text, p_question text, p_lang text, p_depth text,
  p_country text, p_mode text, p_estimate numeric, p_month text, p_limits jsonb
) returns jsonb language plpgsql set search_path = ''
as $$
declare
  found_id uuid;
  usage_id uuid;
  tier jsonb;
  today timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  perform pg_advisory_xact_lock(hashtext('pulso-budget'));

  select id into found_id from public.pulso_research
    where cache_key = p_key and state = 'ready' and mode = p_mode and expires_at > now()
    order by created_at desc limit 1;
  if found_id is not null then
    insert into public.pulso_history (user_id, research_id, cached) values (p_user, found_id, true)
      on conflict (user_id, research_id) do update set asked_at = now();
    return jsonb_build_object('state', 'cached', 'id', found_id);
  end if;

  -- A run that never reported back is given up after three minutes.
  update public.pulso_research set state = 'failed'
    where cache_key = p_key and state = 'pending' and created_at < now() - interval '3 minutes';
  select id into found_id from public.pulso_research where cache_key = p_key and state = 'pending';
  if found_id is not null then
    insert into public.pulso_history (user_id, research_id, cached) values (p_user, found_id, true)
      on conflict (user_id, research_id) do nothing;
    return jsonb_build_object('state', 'pending', 'id', found_id);
  end if;

  tier := public.pulso_tier(p_month, p_limits);
  if tier is null
    or public.pulso_spent(p_month, true) + p_estimate > (p_limits ->> 'monthly')::numeric - (p_limits ->> 'sharedReserve')::numeric
    or public.pulso_spent(p_month) + p_estimate > (p_limits ->> 'monthly')::numeric then
    return jsonb_build_object('state', 'refused', 'reason', 'paused');
  end if;
  if public.pulso_used(p_user, p_month, p_depth) >= (tier ->> p_depth)::integer then
    return jsonb_build_object('state', 'refused', 'reason', 'quota');
  end if;
  if (select count(*) from public.pulso_usage where user_id = p_user and at > now() - interval '1 minute')
       >= (p_limits ->> 'perMinute')::integer then
    return jsonb_build_object('state', 'refused', 'reason', 'rate');
  end if;
  if public.pulso_spent(p_month, true, today) + p_estimate > (p_limits ->> 'daily')::numeric
    or (select count(*) from public.pulso_usage where network = p_network and at >= today)
       >= (p_limits ->> 'perNetworkDaily')::integer then
    return jsonb_build_object('state', 'refused', 'reason', 'daily');
  end if;

  insert into public.pulso_research (cache_key, question, lang, depth, country, mode)
    values (p_key, p_question, p_lang, p_depth, p_country, p_mode) returning id into found_id;
  insert into public.pulso_history (user_id, research_id) values (p_user, found_id);
  insert into public.pulso_usage (month, kind, user_id, network, research_id, estimated)
    values (p_month, p_depth, p_user, p_network, found_id, p_estimate) returning id into usage_id;
  return jsonb_build_object('state', 'started', 'id', found_id, 'usage', usage_id);
end $$;

-- Sets money aside for a shared update. Null when the month's budget can't cover it.
create function public.pulso_reserve(p_kind text, p_topic text, p_estimate numeric, p_month text, p_monthly numeric)
  returns uuid language plpgsql set search_path = ''
as $$
declare usage_id uuid;
begin
  if p_kind not in ('shared', 'benchmark') then raise exception 'kind'; end if;
  perform pg_advisory_xact_lock(hashtext('pulso-budget'));
  if public.pulso_spent(p_month) + p_estimate > p_monthly then return null; end if;
  insert into public.pulso_usage (month, kind, topic, estimated)
    values (p_month, p_kind, p_topic, p_estimate) returning id into usage_id;
  return usage_id;
end $$;

-- Closes a reservation with what really happened. Only the first call counts.
create function public.pulso_settle(
  p_usage uuid, p_charged boolean, p_actual numeric, p_ok boolean, p_problem text, p_latency integer
) returns void language sql set search_path = ''
  as $$
    update public.pulso_usage
    set state = case when p_charged then 'settled' else 'released' end,
        actual = case when p_charged then coalesce(p_actual, estimated) else 0 end,
        ok = p_ok, problem = p_problem, latency_ms = p_latency
    where id = p_usage and state = 'reserved'
  $$;

-- Deleting a question, or the account that asked it, also removes who asked what
-- from the spending record, and the question itself once nobody else asked it.
create function public.pulso_forget() returns trigger language plpgsql set search_path = ''
as $$
begin
  update public.pulso_usage set research_id = null
    where research_id = old.research_id and user_id = old.user_id;
  delete from public.pulso_research r
    where r.id = old.research_id and not r.featured
      and not exists (select 1 from public.pulso_history h where h.research_id = r.id);
  return null;
end $$;
create trigger pulso_history_forget after delete on public.pulso_history
  for each row execute function public.pulso_forget();

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'pulso\_%'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
