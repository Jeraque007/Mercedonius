create table if not exists public.push_subscriptions (
  endpoint text primary key,
  p256dh_key text not null,
  auth_key text not null,
  time_zone text not null,
  device_type text not null check (device_type in ('mobile', 'desktop')),
  last_sent_local_date date not null default date '1970-01-01',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions
  add column if not exists device_type text not null default 'desktop';

alter table public.push_subscriptions
  drop column if exists reminder_hour;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'push_subscriptions_device_type_check'
      and conrelid = 'public.push_subscriptions'::regclass
  ) then
    alter table public.push_subscriptions
      add constraint push_subscriptions_device_type_check
      check (device_type in ('mobile', 'desktop'));
  end if;
end
$$;

alter table public.push_subscriptions enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.push_subscriptions to service_role;
