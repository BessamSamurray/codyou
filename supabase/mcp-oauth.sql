-- OAuth 2.1 tables for the COD YOU MCP server (edge function `mcp`).
-- Applied directly to the hosted project with `supabase db query --remote -f supabase/mcp-oauth.sql`
-- (the repo's Lovable-managed schema lives in supabase/migrations/; this file is
-- kept alongside the edge function that owns these tables).
-- Everything is service-role only: RLS is enabled with no policies and the
-- anon/authenticated roles have no table privileges.

create table if not exists public.mcp_oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  grant_types text[] not null default array['authorization_code', 'refresh_token'],
  token_endpoint_auth_method text not null default 'none',
  scope text not null default 'mcp',
  software_id text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists public.mcp_oauth_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  client_id text not null references public.mcp_oauth_clients(client_id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_uri text not null,
  scope text not null default 'mcp',
  code_challenge text not null,
  code_challenge_method text not null default 'S256',
  resource text,
  family_id uuid not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_codes_expires_at_idx on public.mcp_oauth_codes (expires_at);

create table if not exists public.mcp_oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  token_type text not null check (token_type in ('access', 'refresh')),
  client_id text not null references public.mcp_oauth_clients(client_id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'mcp',
  family_id uuid not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mcp_oauth_tokens_family_idx on public.mcp_oauth_tokens (family_id);
create index if not exists mcp_oauth_tokens_store_idx on public.mcp_oauth_tokens (store_id);
create index if not exists mcp_oauth_tokens_expires_at_idx on public.mcp_oauth_tokens (expires_at);

alter table public.mcp_oauth_clients enable row level security;
alter table public.mcp_oauth_codes enable row level security;
alter table public.mcp_oauth_tokens enable row level security;

revoke all on public.mcp_oauth_clients from anon, authenticated;
revoke all on public.mcp_oauth_codes from anon, authenticated;
revoke all on public.mcp_oauth_tokens from anon, authenticated;
grant all on public.mcp_oauth_clients to service_role;
grant all on public.mcp_oauth_codes to service_role;
grant all on public.mcp_oauth_tokens to service_role;
