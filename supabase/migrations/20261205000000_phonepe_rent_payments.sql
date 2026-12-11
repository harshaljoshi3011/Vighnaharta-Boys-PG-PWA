create table if not exists public.phonepe_rent_payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  resident_id text not null check (length(resident_id) between 1 and 128),
  rent_month text not null check (rent_month ~ '^[A-Za-z]+ [0-9]{4}$'),
  amount_paise bigint not null check (amount_paise >= 100),
  merchant_order_id text not null unique,
  phonepe_order_id text,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  phonepe_transaction_id text,
  paid_at timestamptz,
  last_webhook_event text,
  created_at timestamptz not null default now()
);

create index if not exists phonepe_rent_payments_owner_month_idx
  on public.phonepe_rent_payments (owner_id, rent_month);

alter table public.phonepe_rent_payments enable row level security;

revoke all on public.phonepe_rent_payments from anon, authenticated;
grant select on public.phonepe_rent_payments to authenticated;

create policy "Managers can view their own PhonePe rent payments"
  on public.phonepe_rent_payments
  for select
  to authenticated
  using ((select auth.uid()) = owner_id);
