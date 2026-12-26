-- SteamHub Supabase Schema & Row Level Security (RLS)
-- Run this SQL in your Supabase Dashboard -> SQL Editor.

create table if not exists public.steamhub_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default 'SteamHub User',
  nickname text,
  role text not null default 'learner' check (role in (
    'super_admin',
    'admin',
    'regional_manager',
    'teacher',
    'learner',
    'parent',
    'billing_officer',
    'driver'
  )),
  status text not null default 'active' check (status in ('active', 'disabled')),
  region text not null default 'Gauteng North',
  avatar_emoji text not null default '🚀',
  avatar_url text,
  bio text,
  points integer not null default 0,
  streak_days integer not null default 1,
  course_ids text[] not null default array['Coding Foundations']::text[],
  app_ids text[] not null default array['makecode', 'scratch', 'tinkercad', 'codeorg']::text[],
  linked_learner_ids text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.steamhub_site_config (
  id text primary key,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.steamhub_workspace_records (
  id text primary key,
  collection text not null,
  payload jsonb not null,
  owner_id uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_steamhub_workspace_collection
  on public.steamhub_workspace_records (collection);

alter table public.steamhub_profiles enable row level security;
alter table public.steamhub_site_config enable row level security;
alter table public.steamhub_workspace_records enable row level security;

-- Helper: check if current signed-in user is an admin
create or replace function public.is_steamhub_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.steamhub_profiles
    where id = auth.uid()
      and role in ('super_admin', 'admin')
      and status = 'active'
  );
$$;

-- Profiles: users can read their own profile; admins can read all
drop policy if exists "steamhub_profiles_select_own" on public.steamhub_profiles;
create policy "steamhub_profiles_select_own"
  on public.steamhub_profiles for select
  using (auth.uid() = id or public.is_steamhub_admin());

-- Profiles: users can insert their own initial learner profile only
drop policy if exists "steamhub_profiles_insert_own" on public.steamhub_profiles;
create policy "steamhub_profiles_insert_own"
  on public.steamhub_profiles for insert
  with check (
    auth.uid() = id
    and role = 'learner'
  );

-- Profiles: users can update their own non-privileged profile fields; admins can update any
drop policy if exists "steamhub_profiles_update_own" on public.steamhub_profiles;
create policy "steamhub_profiles_update_own"
  on public.steamhub_profiles for update
  using (auth.uid() = id or public.is_steamhub_admin())
  with check (
    public.is_steamhub_admin()
    or (
      auth.uid() = id
      and role = (select role from public.steamhub_profiles where id = auth.uid())
      and status = (select status from public.steamhub_profiles where id = auth.uid())
    )
  );

-- Site config: public read for branding/logos/login page; admin-only write
drop policy if exists "steamhub_site_config_read" on public.steamhub_site_config;
create policy "steamhub_site_config_read"
  on public.steamhub_site_config for select
  using (true);

drop policy if exists "steamhub_site_config_admin_write" on public.steamhub_site_config;
create policy "steamhub_site_config_admin_write"
  on public.steamhub_site_config for all
  using (public.is_steamhub_admin())
  with check (public.is_steamhub_admin());

-- Workspace records: owners and admins can manage records
drop policy if exists "steamhub_workspace_records_select" on public.steamhub_workspace_records;
create policy "steamhub_workspace_records_select"
  on public.steamhub_workspace_records for select
  using (owner_id = auth.uid() or public.is_steamhub_admin());

drop policy if exists "steamhub_workspace_records_write" on public.steamhub_workspace_records;
create policy "steamhub_workspace_records_write"
  on public.steamhub_workspace_records for all
  using (owner_id = auth.uid() or public.is_steamhub_admin())
  with check (owner_id = auth.uid() or public.is_steamhub_admin());
