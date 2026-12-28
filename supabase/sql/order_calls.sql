-- COD YOU: order call log for Twilio IVR confirmation.
-- Apply this in Lovable/Supabase before deploying the Twilio edge functions.
-- Do not put this file in supabase/migrations; Lovable owns migrations.

create table if not exists public.order_calls (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  provider_call_id text not null unique,
  from_number text,
  to_number text not null,
  status text not null default 'queued'
    check (status in ('queued', 'ringing', 'in_progress', 'answered', 'completed', 'no_answer', 'failed', 'canceled')),
  result text check (result in ('answered', 'refused', 'no_answer', 'failed')),
  choice text,
  attempted_at timestamptz not null default now(),
  answered_at timestamptz,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_order_calls_order_id
  on public.order_calls (order_id);

create index if not exists idx_order_calls_store_id
  on public.order_calls (store_id);

alter table public.order_calls enable row level security;

drop policy if exists order_calls_member_select on public.order_calls;
create policy order_calls_member_select on public.order_calls
  for select to authenticated
  using (public.is_store_member(store_id));