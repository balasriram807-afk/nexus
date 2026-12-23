-- =============================================================================
-- Migration 002: Non-Recursive RLS Helpers, Security Policies & Safe RPCs
--
-- Security design principles:
--   1. All team membership / role checks go through SECURITY DEFINER helpers
--      with fixed search_path = public to avoid recursive RLS policies.
--   2. Members cannot promote themselves to admin/owner or change their role.
--   3. Invitation token hashes are NEVER exposed via public/client SELECTs.
--   4. Workspace creation atomically adds the caller as 'owner'.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Updated-at trigger helper
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['profiles', 'teams', 'projects', 'tasks', 'task_comments']
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.handle_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Auto-create profile row on auth.users signup
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Non-recursive RBAC helper functions
-- -----------------------------------------------------------------------------
create or replace function public.get_team_role(target_team_id uuid, target_user_id uuid default auth.uid())
returns public.team_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.team_members
  where team_id = target_team_id
    and user_id = target_user_id
  limit 1;
$$;

create or replace function public.is_team_member(target_team_id uuid, target_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_members
    where team_id = target_team_id
      and user_id = target_user_id
  );
$$;

create or replace function public.is_team_admin_or_owner(target_team_id uuid, target_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_members
    where team_id = target_team_id
      and user_id = target_user_id
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_team_owner(target_team_id uuid, target_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_members
    where team_id = target_team_id
      and user_id = target_user_id
      and role = 'owner'
  );
$$;

create or replace function public.shares_team_with(other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.team_members tm1
    join public.team_members tm2 on tm1.team_id = tm2.team_id
    where tm1.user_id = auth.uid()
      and tm2.user_id = other_user_id
  );
$$;

create or replace function public.project_team_id(target_project_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select team_id from public.projects where id = target_project_id limit 1;
$$;

create or replace function public.task_team_id(target_task_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.team_id
  from public.tasks t
  join public.projects p on p.id = t.project_id
  where t.id = target_task_id
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- Atomic RPC: Create workspace + assign caller as owner
-- -----------------------------------------------------------------------------
create or replace function public.create_team_with_owner(
  team_name text,
  team_description text default null
)
returns public.teams
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_id uuid := auth.uid();
  cleaned_name text := trim(coalesce(team_name, ''));
  base_slug text;
  final_slug text;
  created_team public.teams;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if char_length(cleaned_name) < 2 or char_length(cleaned_name) > 120 then
    raise exception 'Workspace name must be between 2 and 120 characters';
  end if;

  base_slug := regexp_replace(lower(cleaned_name), '[^a-z0-9]+', '-', 'g');
  base_slug := trim(both '-' from base_slug);
  if base_slug = '' then
    base_slug := 'workspace';
  end if;
  final_slug := base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  insert into public.teams (name, slug, description, created_by)
  values (cleaned_name, final_slug, nullif(trim(coalesce(team_description, '')), ''), caller_id)
  returning * into created_team;

  insert into public.team_members (team_id, user_id, role)
  values (created_team.id, caller_id, 'owner');

  insert into public.activity_logs (team_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    created_team.id,
    caller_id,
    'team.created',
    'team',
    created_team.id,
    jsonb_build_object('name', created_team.name)
  );

  return created_team;
end;
$$;

-- -----------------------------------------------------------------------------
-- Secure Invitation RPCs (Token hashes never leave PostgreSQL)
-- -----------------------------------------------------------------------------
create or replace function public.create_team_invitation(
  target_team_id uuid,
  invite_email text,
  invite_role public.team_role default 'member',
  expires_in_days integer default 7
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  caller_id uuid := auth.uid();
  cleaned_email text := lower(trim(coalesce(invite_email, '')));
  raw_token text;
  hashed_token text;
  inv public.team_invitations;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_team_admin_or_owner(target_team_id, caller_id) then
    raise exception 'Only workspace owners and admins can invite members';
  end if;

  if invite_role = 'owner' then
    raise exception 'Cannot invite someone directly as owner';
  end if;

  if cleaned_email = '' or cleaned_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please provide a valid email address';
  end if;

  -- Cancel any duplicate pending invite for same email & team
  update public.team_invitations
  set status = 'cancelled'
  where team_id = target_team_id
    and lower(email) = cleaned_email
    and status = 'pending';

  raw_token := encode(gen_random_bytes(24), 'hex');
  hashed_token := encode(digest(raw_token, 'sha256'), 'hex');

  insert into public.team_invitations (
    team_id, email, role, token_hash, status, invited_by, expires_at
  )
  values (
    target_team_id,
    cleaned_email,
    invite_role,
    hashed_token,
    'pending',
    caller_id,
    now() + make_interval(days => greatest(1, least(expires_in_days, 30)))
  )
  returning * into inv;

  insert into public.activity_logs (team_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    target_team_id,
    caller_id,
    'invitation.created',
    'invitation',
    inv.id,
    jsonb_build_object('email', inv.email, 'role', inv.role)
  );

  -- Return raw_token ONCE to the creator so they can share or email the invite link.
  return jsonb_build_object(
    'id', inv.id,
    'team_id', inv.team_id,
    'email', inv.email,
    'role', inv.role,
    'status', inv.status,
    'expires_at', inv.expires_at,
    'created_at', inv.created_at,
    'invite_token', raw_token
  );
end;
$$;

create or replace function public.get_invitation_preview(raw_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  hashed_token text;
  result jsonb;
begin
  if raw_token is null or length(trim(raw_token)) < 16 then
    return null;
  end if;

  hashed_token := encode(digest(trim(raw_token), 'sha256'), 'hex');

  select jsonb_build_object(
    'id', i.id,
    'team_id', i.team_id,
    'team_name', t.name,
    'email', i.email,
    'role', i.role,
    'status', case when i.status = 'pending' and i.expires_at < now() then 'expired' else i.status end,
    'expires_at', i.expires_at
  )
  into result
  from public.team_invitations i
  join public.teams t on t.id = i.team_id
  where i.token_hash = hashed_token
  limit 1;

  return result;
end;
$$;

create or replace function public.accept_team_invitation(raw_token text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  caller_id uuid := auth.uid();
  caller_email text;
  hashed_token text;
  inv public.team_invitations;
begin
  if caller_id is null then
    raise exception 'Please sign in to accept this invitation';
  end if;

  select lower(email) into caller_email from auth.users where id = caller_id;
  hashed_token := encode(digest(trim(coalesce(raw_token, '')), 'sha256'), 'hex');

  select * into inv
  from public.team_invitations
  where token_hash = hashed_token
  for update;

  if inv.id is null then
    raise exception 'Invitation not found or invalid';
  end if;

  if inv.status <> 'pending' then
    raise exception 'This invitation is no longer active';
  end if;

  if inv.expires_at < now() then
    -- Raising an exception rolls back this transaction, including an attempted
    -- status update. Keep the stored status pending; preview reports it expired.
    raise exception 'This invitation has expired';
  end if;

  if caller_email is distinct from lower(inv.email) then
    raise exception 'Please sign in with the invited email address (%) to accept', inv.email;
  end if;

  insert into public.team_members (team_id, user_id, role)
  values (inv.team_id, caller_id, inv.role)
  on conflict (team_id, user_id) do nothing;

  update public.team_invitations
  set status = 'accepted', accepted_at = now()
  where id = inv.id;

  insert into public.activity_logs (team_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    inv.team_id,
    caller_id,
    'member.joined',
    'team_member',
    caller_id,
    jsonb_build_object('role', inv.role, 'email', inv.email)
  );

  return inv.team_id;
end;
$$;

-- Safe view excluding token_hash for client queries
create or replace view public.team_invitations_safe
with (security_invoker = true) as
select
  id,
  team_id,
  email,
  role,
  status,
  invited_by,
  expires_at,
  accepted_at,
  created_at
from public.team_invitations;

-- -----------------------------------------------------------------------------
-- Enable RLS on core tables
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.activity_logs enable row level security;
alter table public.team_invitations enable row level security;

-- Drop & recreate policies cleanly so migration is re-runnable
-- Profiles
drop policy if exists "profiles_select_self_or_teammates" on public.profiles;
create policy "profiles_select_self_or_teammates"
  on public.profiles for select
  using (auth.uid() = id or public.shares_team_with(id));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Teams
drop policy if exists "teams_select_member" on public.teams;
create policy "teams_select_member"
  on public.teams for select
  using (public.is_team_member(id));

drop policy if exists "teams_insert_authenticated" on public.teams;
create policy "teams_insert_authenticated"
  on public.teams for insert
  with check (auth.uid() = created_by);

drop policy if exists "teams_update_admin_or_owner" on public.teams;
create policy "teams_update_admin_or_owner"
  on public.teams for update
  using (public.is_team_admin_or_owner(id))
  with check (public.is_team_admin_or_owner(id));

drop policy if exists "teams_delete_owner" on public.teams;
create policy "teams_delete_owner"
  on public.teams for delete
  using (public.is_team_owner(id));

-- Team members (prevent self-promotion!)
drop policy if exists "team_members_select_member" on public.team_members;
create policy "team_members_select_member"
  on public.team_members for select
  using (public.is_team_member(team_id));

drop policy if exists "team_members_insert_admin_or_owner" on public.team_members;
create policy "team_members_insert_admin_or_owner"
  on public.team_members for insert
  with check (
    public.is_team_admin_or_owner(team_id)
    and role <> 'owner'
  );

drop policy if exists "team_members_update_owner_only" on public.team_members;
create policy "team_members_update_owner_only"
  on public.team_members for update
  using (
    public.is_team_owner(team_id)
    and user_id <> auth.uid()
  )
  with check (
    public.is_team_owner(team_id)
    and role in ('admin', 'member')
  );

drop policy if exists "team_members_delete_admin_or_self" on public.team_members;
create policy "team_members_delete_admin_or_self"
  on public.team_members for delete
  using (
    (public.is_team_owner(team_id) and user_id <> auth.uid())
    or (public.is_team_admin_or_owner(team_id) and role = 'member')
    or (user_id = auth.uid() and role <> 'owner')
  );

-- Projects
drop policy if exists "projects_select_member" on public.projects;
create policy "projects_select_member"
  on public.projects for select
  using (public.is_team_member(team_id));

drop policy if exists "projects_insert_member" on public.projects;
create policy "projects_insert_member"
  on public.projects for insert
  with check (public.is_team_admin_or_owner(team_id));

drop policy if exists "projects_update_admin_or_owner" on public.projects;
create policy "projects_update_admin_or_owner"
  on public.projects for update
  using (public.is_team_admin_or_owner(team_id))
  with check (public.is_team_admin_or_owner(team_id));

drop policy if exists "projects_delete_admin_or_owner" on public.projects;
create policy "projects_delete_admin_or_owner"
  on public.projects for delete
  using (public.is_team_admin_or_owner(team_id));

-- Tasks
drop policy if exists "tasks_select_member" on public.tasks;
create policy "tasks_select_member"
  on public.tasks for select
  using (public.is_team_member(public.project_team_id(project_id)));

drop policy if exists "tasks_insert_member" on public.tasks;
create policy "tasks_insert_member"
  on public.tasks for insert
  with check (public.is_team_member(public.project_team_id(project_id)));

drop policy if exists "tasks_update_member" on public.tasks;
create policy "tasks_update_member"
  on public.tasks for update
  using (public.is_team_member(public.project_team_id(project_id)))
  with check (public.is_team_member(public.project_team_id(project_id)));

drop policy if exists "tasks_delete_member" on public.tasks;
create policy "tasks_delete_member"
  on public.tasks for delete
  using (
    public.is_team_admin_or_owner(public.project_team_id(project_id))
    or created_by = auth.uid()
  );

-- Task comments
drop policy if exists "comments_select_member" on public.task_comments;
create policy "comments_select_member"
  on public.task_comments for select
  using (public.is_team_member(public.task_team_id(task_id)));

drop policy if exists "comments_insert_member" on public.task_comments;
create policy "comments_insert_member"
  on public.task_comments for insert
  with check (
    author_id = auth.uid()
    and public.is_team_member(public.task_team_id(task_id))
  );

drop policy if exists "comments_update_author" on public.task_comments;
create policy "comments_update_author"
  on public.task_comments for update
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

drop policy if exists "comments_delete_author_or_admin" on public.task_comments;
create policy "comments_delete_author_or_admin"
  on public.task_comments for delete
  using (
    author_id = auth.uid()
    or public.is_team_admin_or_owner(public.task_team_id(task_id))
  );

-- Activity logs
drop policy if exists "activity_logs_select_member" on public.activity_logs;
create policy "activity_logs_select_member"
  on public.activity_logs for select
  using (public.is_team_member(team_id));

drop policy if exists "activity_logs_insert_member" on public.activity_logs;
create policy "activity_logs_insert_member"
  on public.activity_logs for insert
  with check (
    public.is_team_member(team_id)
    and actor_id = auth.uid()
  );

-- Team invitations (strictly admin/owner; clients read via team_invitations_safe)
drop policy if exists "invitations_select_admin" on public.team_invitations;
create policy "invitations_select_admin"
  on public.team_invitations for select
  using (public.is_team_admin_or_owner(team_id));

drop policy if exists "invitations_update_admin" on public.team_invitations;
create policy "invitations_update_admin"
  on public.team_invitations for update
  using (public.is_team_admin_or_owner(team_id))
  with check (public.is_team_admin_or_owner(team_id));

drop policy if exists "invitations_delete_admin" on public.team_invitations;
create policy "invitations_delete_admin"
  on public.team_invitations for delete
  using (public.is_team_admin_or_owner(team_id));

-- Revoke direct token_hash column access from authenticated/anon roles
revoke select (token_hash) on public.team_invitations from anon, authenticated;
grant select on public.team_invitations_safe to authenticated;
grant execute on function public.create_team_with_owner(text, text) to authenticated;
grant execute on function public.create_team_invitation(uuid, text, public.team_role, integer) to authenticated;
grant execute on function public.get_invitation_preview(text) to anon, authenticated;
grant execute on function public.accept_team_invitation(text) to authenticated;
