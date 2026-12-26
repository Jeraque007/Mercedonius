-- One free trial per person: stops the same device, or the same inbox
-- written another way, from starting a new 15-day trial.
--
-- Safe to run while the previous app version is live: it only adds things.
-- Run it BEFORE deploying the app version that calls start_trial().

-- Why an account has no trial. Null = it had one (includes every account
-- that existed before this migration). 'pending' and 'busy_network' are
-- looked at again on the next visit; the others are final.
alter table public.subscriptions
  add column if not exists trial_denied text
  check (trial_denied in ('pending', 'device', 'email', 'disposable', 'busy_network'));

-- Which inboxes and devices have used a trial. Holds keyed hashes only, never
-- the address, device marker or IP itself. Rows outlive a deleted account (that
-- is the point) and are removed 12 months after they were last seen.
create table if not exists public.trial_claims (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  email_key text not null,
  device_key text not null,
  -- Only on the row that started a trial; cleared after 2 days.
  ip_key text,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, device_key)
);

create index if not exists trial_claims_email_key_idx on public.trial_claims (email_key);
create index if not exists trial_claims_device_key_idx on public.trial_claims (device_key);
create index if not exists trial_claims_ip_key_idx on public.trial_claims (ip_key) where ip_key is not null;

-- No policies: only the server (service role) can touch this table.
alter table public.trial_claims enable row level security;
revoke all on table public.trial_claims from public, anon, authenticated;
grant select, insert, update, delete on table public.trial_claims to service_role;

-- Start the account's trial if it is allowed one, and remember the device.
create or replace function public.start_trial(
  p_user_id uuid,
  p_email_key text,
  p_device_key text,
  p_ip_key text,
  p_disposable boolean,
  p_trial_days integer,
  p_ip_daily_limit integer
) returns void
language plpgsql
set search_path = ''
as $$
declare
  v_row public.subscriptions;
  v_denied text;
begin
  select * into v_row from public.subscriptions where user_id = p_user_id;

  if v_row.user_id is null
     or (v_row.trial_denied in ('pending', 'busy_network') and v_row.paid_through is null) then
    -- One decision at a time, so two sign-ins at once cannot both pass.
    perform pg_advisory_xact_lock(hashtext('mercedonius_start_trial'));
    select * into v_row from public.subscriptions where user_id = p_user_id;

    if v_row.user_id is null
       or (v_row.trial_denied in ('pending', 'busy_network') and v_row.paid_through is null) then
      delete from public.trial_claims where last_seen_at < now() - interval '12 months';
      update public.trial_claims set ip_key = null
        where ip_key is not null and started_at < now() - interval '2 days';

      v_denied := case
        when p_disposable then 'disposable'
        when exists (select 1 from public.trial_claims where email_key = p_email_key) then 'email'
        when exists (select 1 from public.trial_claims where device_key = p_device_key) then 'device'
        when p_ip_key is not null and (
          select count(*) from public.trial_claims
          where ip_key = p_ip_key and started_at > now() - interval '24 hours'
        ) >= p_ip_daily_limit then 'busy_network'
      end;

      insert into public.subscriptions as s (user_id, trial_started_at, trial_ends_at, trial_denied)
      values (
        p_user_id,
        now(),
        case when v_denied is null then now() + make_interval(days => p_trial_days) else now() end,
        v_denied
      )
      on conflict (user_id) do update set
        trial_started_at = excluded.trial_started_at,
        trial_ends_at = excluded.trial_ends_at,
        trial_denied = excluded.trial_denied,
        updated_at = now();

      if v_denied is null then
        insert into public.trial_claims (user_id, email_key, device_key, ip_key)
        values (p_user_id, p_email_key, p_device_key, p_ip_key);
      end if;
      return;
    end if;
  end if;

  -- The account already used its trial: remember this device too (10 at most).
  if v_row.trial_denied is null then
    update public.trial_claims set last_seen_at = now(), email_key = p_email_key
      where user_id = p_user_id and device_key = p_device_key
        and (last_seen_at < now() - interval '1 day' or email_key <> p_email_key);
    if (select count(*) from public.trial_claims where user_id = p_user_id) < 10 then
      insert into public.trial_claims (user_id, email_key, device_key)
      values (p_user_id, p_email_key, p_device_key)
      on conflict (user_id, device_key) do nothing;
    end if;
  end if;
end;
$$;

revoke all on function public.start_trial(uuid, text, text, text, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.start_trial(uuid, text, text, text, boolean, integer, integer)
  to service_role;
