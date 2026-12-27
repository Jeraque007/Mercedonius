-- Yearly birthday email (app/api/cron/birthday-emails).
-- Run this BEFORE deploying the app version that uses it: saving a profile
-- writes time_zone, so it fails until the column exists. Safe to run twice.

begin;

alter table public.users
  -- An account can be saved before a birth date is entered.
  alter column birth_date drop not null,
  add column if not exists time_zone text,
  add column if not exists birthday_email boolean not null default true,
  -- Year of the last birthday email, so nobody gets two.
  add column if not exists birthday_email_year integer,
  -- 14 March → 314.
  add column if not exists birth_month_day integer generated always as (
    (extract(month from birth_date) * 100 + extract(day from birth_date))::integer
  ) stored;

create index if not exists users_birth_month_day_idx
  on public.users (birth_month_day) where birthday_email;

grant select, update on table public.users to service_role;

commit;
