-- =============================================================================
-- Migration 001: Verify / Reference Core Schema for Nexus
-- Project: nexus (dlbmrqocwzavbviifwdn) | Region: South Asia (Mumbai)
--
-- IMPORTANT:
-- This migration is strictly IDEMPOTENT and NON-DESTRUCTIVE.
-- It does NOT drop tables, columns, enums, or data.
-- If your existing Supabase project already has these tables, review any
-- column-name differences before running 002 and 003.
-- See the verification query at the bottom of this file.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Enum Types
-- -----------------------------------------------------------------------------
do $$
begin
  create type public.team_role as enum ('owner', 'admin', 'member');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.project_status as enum (
    'planning',
    'active',
    'on_hold',
    'completed',
    'archived'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.task_status as enum (
    'todo',
    'in_progress',
    'review',
    'done'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.task_priority as enum (
    'low',
    'medium',
    'high',
    'urgent'
  );
exception
  when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- Core Tables (Created only if absent)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  bio text,
  job_title text,
  onboarding_completed boolean not null default false,
  onboarding_step integer not null default 1 check (onboarding_step between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  slug text unique,
  description text,
  avatar_url text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.team_role not null default 'member',
  joined_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text,
  status public.project_status not null default 'planning',
  start_date date,
  due_date date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  assignee_id uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  due_date date,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  email text not null,
  role public.team_role not null default 'member' check (role <> 'owner'),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled', 'expired')),
  invited_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Safe column additions for existing deployments (non-destructive)
-- -----------------------------------------------------------------------------
alter table public.profiles add column if not exists job_title text;
alter table public.profiles add column if not exists onboarding_completed boolean not null default false;
alter table public.profiles add column if not exists onboarding_step integer not null default 1;

-- -----------------------------------------------------------------------------
-- Helpful Indexes
-- -----------------------------------------------------------------------------
create index if not exists idx_team_members_user_id on public.team_members (user_id);
create index if not exists idx_team_members_team_id on public.team_members (team_id);
create index if not exists idx_projects_team_id on public.projects (team_id);
create index if not exists idx_projects_status on public.projects (status);
create index if not exists idx_tasks_project_id on public.tasks (project_id);
create index if not exists idx_tasks_assignee_id on public.tasks (assignee_id);
create index if not exists idx_tasks_status on public.tasks (status);
create index if not exists idx_tasks_due_date on public.tasks (due_date);
create index if not exists idx_task_comments_task_id on public.task_comments (task_id);
create index if not exists idx_activity_logs_team_created on public.activity_logs (team_id, created_at desc);
create index if not exists idx_activity_logs_project_created on public.activity_logs (project_id, created_at desc);
create index if not exists idx_team_invitations_team_id on public.team_invitations (team_id);
create index if not exists idx_team_invitations_email on public.team_invitations (lower(email));

-- -----------------------------------------------------------------------------
-- Optional Schema Inspection Query (Run manually in Supabase SQL Editor)
-- -----------------------------------------------------------------------------
-- select table_name, column_name, data_type, udt_name, is_nullable
-- from information_schema.columns
-- where table_schema = 'public'
--   and table_name in (
--     'profiles', 'teams', 'team_members', 'projects',
--     'tasks', 'task_comments', 'activity_logs', 'team_invitations'
--   )
-- order by table_name, ordinal_position;
