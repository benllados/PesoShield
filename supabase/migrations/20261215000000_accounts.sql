-- Saved records. Every row belongs to one person, and the policies below are
-- what keeps one account out of another's, whatever the app asks for.

create table public.movements (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Made on the device, so sending the same movement twice cannot duplicate it.
  id text not null check (char_length(id) between 1 and 64),
  date date not null,
  description text not null default '' check (char_length(description) <= 200),
  -- Always pesos. A pension paid in another currency keeps its own figures in `pension`.
  amount numeric(14, 2) not null check (amount > 0),
  type text not null check (type in ('gasto', 'ingreso')),
  category text not null check (
    category in ('vivienda', 'alimentos', 'servicios', 'transporte', 'salud', 'otros')
  ),
  payout text check (char_length(payout) <= 40),
  -- Confirmed statement fields. Deductions live here only, never as expenses.
  pension jsonb check (
    pension is null
    or (type = 'ingreso' and jsonb_typeof(pension) = 'object' and pg_column_size(pension) < 2000)
  ),
  created_at timestamptz not null default now(),
  -- Per person: an id used by someone else is neither blocked nor revealed.
  primary key (user_id, id)
);

create index movements_by_date on public.movements (user_id, date);

create table public.budget_plans (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  category text not null check (
    category in ('vivienda', 'alimentos', 'servicios', 'transporte', 'salud', 'otros')
  ),
  planned numeric(14, 2) not null check (planned >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, month, category)
);

alter table public.movements enable row level security;
alter table public.budget_plans enable row level security;

create policy "own movements" on public.movements for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own budget plans" on public.budget_plans for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.movements, public.budget_plans from anon, authenticated;
grant select, insert, update, delete on public.movements, public.budget_plans to authenticated;

-- Closes the caller's own account; their rows go with it.
create function public.delete_own_account() returns void
  language sql security definer set search_path = ''
  as $$ delete from auth.users where id = (select auth.uid()) $$;

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
