-- Recurring costs, the payments that settle them, and homes.

-- {"id", "month"}: which recurring cost this expense paid, and for which month.
alter table public.movements add column bill jsonb check (
  bill is null or (type = 'gasto' and jsonb_typeof(bill) = 'object' and pg_column_size(bill) < 400)
);

create table public.bills (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 80),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (
    category in ('vivienda', 'alimentos', 'servicios', 'transporte', 'salud', 'otros')
  ),
  day smallint not null check (day between 1 and 31),
  since text not null check (since ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- A home and its valuations are read and written as one, so they are kept as one.
create table public.properties (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 60000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.bills enable row level security;
alter table public.properties enable row level security;

create policy "own bills" on public.bills for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own properties" on public.properties for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.bills, public.properties from anon, authenticated;
grant select, insert, update, delete on public.bills, public.properties to authenticated;
