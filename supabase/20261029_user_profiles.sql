-- Store verified user email and birth-sky details under the authenticated
-- Supabase user ID. RLS keeps each profile private to its owner.

alter table public.users
  alter column name drop not null,
  add column if not exists birth_time time,
  add column if not exists birth_location text,
  add column if not exists birth_timezone text,
  add column if not exists birth_latitude double precision,
  add column if not exists birth_longitude double precision;

drop policy if exists "Users can read own data" on public.users;
drop policy if exists "Service role full access" on public.users;
drop policy if exists "Users can read own profile" on public.users;
drop policy if exists "Users can insert own profile" on public.users;
drop policy if exists "Users can update own profile" on public.users;

create policy "Users can read own profile" on public.users
  for select to authenticated
  using (auth.uid() = id);

create policy "Users can insert own profile" on public.users
  for insert to authenticated
  with check (auth.uid() = id);

create policy "Users can update own profile" on public.users
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
