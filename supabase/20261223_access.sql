-- Paid access: 15-day trials, monthly recurring subscriptions and annual
-- once-off payments, all tied to the signed-in Supabase user.
--
-- Only the server (service role) writes these tables: /api/access creates
-- the trial row at first sign-in, /api/payfast/initiate records a pending
-- payment, and /api/payfast/notify (PayFast-verified) records the result.
-- Signed-in users may read their own rows; nobody else can.

-- One row per account. Created at first sign-in, which starts the trial.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default now() + interval '15 days',
  plan text check (plan in ('monthly', 'annual')),
  -- Paid access lasts until this moment (monthly adds a short grace period in code).
  paid_through timestamptz,
  -- Monthly recurring billing only: 'active' while PayFast keeps charging.
  subscription_status text check (subscription_status in ('active', 'cancelled')),
  -- PayFast recurring-billing token, needed to cancel or query the subscription.
  payfast_token text,
  -- Secret part of the personal phone-calendar (iCal) feed address.
  feed_token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per checkout started. The expected amount is stored so the
-- PayFast notification can be checked against it.
create table if not exists public.payments (
  m_payment_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null check (plan in ('monthly', 'annual')),
  amount_zar numeric(10, 2) not null check (amount_zar > 0),
  status text not null default 'pending'
    check (status in ('pending', 'complete', 'failed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id);

-- Every verified PayFast notification. The primary key makes processing
-- idempotent: PayFast may send the same notification more than once, and
-- each monthly renewal arrives with a new pf_payment_id.
create table if not exists public.payment_events (
  pf_payment_id text not null,
  payment_status text not null,
  m_payment_id text not null references public.payments (m_payment_id) on delete cascade,
  amount_gross numeric(10, 2),
  token text,
  received_at timestamptz not null default now(),
  primary key (pf_payment_id, payment_status)
);

-- Daily reminders now belong to an account, so access can be checked.
alter table public.push_subscriptions
  add column if not exists user_id uuid references auth.users (id) on delete cascade;

create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

-- Row level security: owners can read, only the service role writes.
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.payment_events enable row level security;

drop policy if exists "Users can read own subscription" on public.subscriptions;
create policy "Users can read own subscription" on public.subscriptions
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can read own payments" on public.payments;
create policy "Users can read own payments" on public.payments
  for select to authenticated
  using (auth.uid() = user_id);

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.subscriptions to service_role;
grant select, insert, update, delete on table public.payments to service_role;
grant select, insert, update, delete on table public.payment_events to service_role;
grant select on table public.subscriptions to authenticated;
grant select on table public.payments to authenticated;
