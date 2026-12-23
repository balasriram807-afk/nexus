-- =============================================================================
-- Migration 003: Documents, Notifications, Favorites, Preferences & Storage
--
-- Additive tables supporting Nexus features beyond the initial 8-table schema:
--   - project_documents  (Supabase Storage metadata)
--   - notifications      (Real event-driven notifications)
--   - project_favorites  (Per-user pinned/favorited projects)
--   - user_preferences   (Appearance, reduced motion, notification settings)
--   - Storage buckets: project-files (private), avatars (public read)
--   - Database triggers for real notifications & activity logs
--   - Supabase Realtime publication membership
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Project Documents
-- -----------------------------------------------------------------------------
create table if not exists public.project_documents (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 255),
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null check (size_bytes >= 0 and size_bytes <= 52428800),
  created_at timestamptz not null default now()
);

create index if not exists idx_project_documents_team_id on public.project_documents (team_id);
create index if not exists idx_project_documents_project_id on public.project_documents (project_id);

alter table public.project_documents enable row level security;

drop policy if exists "docs_select_member" on public.project_documents;
create policy "docs_select_member"
  on public.project_documents for select
  using (public.is_team_member(team_id));

drop policy if exists "docs_insert_member" on public.project_documents;
create policy "docs_insert_member"
  on public.project_documents for insert
  with check (
    public.is_team_member(team_id)
    and uploaded_by = auth.uid()
    and team_id = public.project_team_id(project_id)
  );

drop policy if exists "docs_delete_uploader_or_admin" on public.project_documents;
create policy "docs_delete_uploader_or_admin"
  on public.project_documents for delete
  using (
    uploaded_by = auth.uid()
    or public.is_team_admin_or_owner(team_id)
  );

-- -----------------------------------------------------------------------------
-- Notifications (Real event-driven, never seeded with fake data)
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null check (type in (
    'task_assigned',
    'task_status_changed',
    'task_comment',
    'task_deadline',
    'project_updated',
    'team_invitation',
    'member_joined'
  )),
  title text not null,
  body text not null default '',
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);
create index if not exists idx_notifications_user_unread on public.notifications (user_id) where is_read = false;

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own"
  on public.notifications for delete
  using (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Project Favorites
-- -----------------------------------------------------------------------------
create table if not exists public.project_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, project_id)
);

create index if not exists idx_project_favorites_user_id on public.project_favorites (user_id);

alter table public.project_favorites enable row level security;

drop policy if exists "favorites_select_own" on public.project_favorites;
create policy "favorites_select_own"
  on public.project_favorites for select
  using (user_id = auth.uid());

drop policy if exists "favorites_insert_own_member" on public.project_favorites;
create policy "favorites_insert_own_member"
  on public.project_favorites for insert
  with check (
    user_id = auth.uid()
    and public.is_team_member(public.project_team_id(project_id))
  );

drop policy if exists "favorites_delete_own" on public.project_favorites;
create policy "favorites_delete_own"
  on public.project_favorites for delete
  using (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- User Preferences
-- -----------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  reduced_motion boolean not null default false,
  notify_task_assigned boolean not null default true,
  notify_comments boolean not null default true,
  notify_status_changes boolean not null default true,
  notify_deadlines boolean not null default true,
  email_notifications boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "preferences_own_all" on public.user_preferences;
create policy "preferences_own_all"
  on public.user_preferences for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Automatic Triggers for Real Notifications
-- -----------------------------------------------------------------------------
create or replace function public.notify_on_task_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  proj_team_id uuid;
  proj_name text;
begin
  select team_id, name into proj_team_id, proj_name
  from public.projects where id = new.project_id;

  -- Notify assignee on task assignment
  if (tg_op = 'INSERT' and new.assignee_id is not null and new.assignee_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid))
     or (tg_op = 'UPDATE' and new.assignee_id is distinct from old.assignee_id and new.assignee_id is not null and new.assignee_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)) then
    insert into public.notifications (user_id, team_id, actor_id, type, title, body, link_url)
    values (
      new.assignee_id,
      proj_team_id,
      auth.uid(),
      'task_assigned',
      'Task assigned to you',
      new.title || ' in ' || coalesce(proj_name, 'project'),
      '/app/projects/' || new.project_id || '?tab=board&task=' || new.id
    );
  end if;

  -- Notify assignee on status change by someone else
  if tg_op = 'UPDATE'
     and new.status is distinct from old.status
     and new.assignee_id is not null
     and new.assignee_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) then
    insert into public.notifications (user_id, team_id, actor_id, type, title, body, link_url)
    values (
      new.assignee_id,
      proj_team_id,
      auth.uid(),
      'task_status_changed',
      'Task status updated',
      new.title || ' moved to ' || replace(new.status::text, '_', ' '),
      '/app/projects/' || new.project_id || '?tab=board&task=' || new.id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_task_change on public.tasks;
create trigger trg_notify_task_change
  after insert or update on public.tasks
  for each row execute function public.notify_on_task_change();

create or replace function public.notify_on_task_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t record;
  proj_team_id uuid;
begin
  select id, title, project_id, assignee_id, created_by into t
  from public.tasks where id = new.task_id;

  select team_id into proj_team_id from public.projects where id = t.project_id;

  if t.assignee_id is not null and t.assignee_id <> new.author_id then
    insert into public.notifications (user_id, team_id, actor_id, type, title, body, link_url)
    values (
      t.assignee_id,
      proj_team_id,
      new.author_id,
      'task_comment',
      'New comment on ' || t.title,
      left(new.content, 160),
      '/app/projects/' || t.project_id || '?tab=board&task=' || t.id
    );
  end if;

  if t.created_by is not null and t.created_by <> new.author_id and t.created_by is distinct from t.assignee_id then
    insert into public.notifications (user_id, team_id, actor_id, type, title, body, link_url)
    values (
      t.created_by,
      proj_team_id,
      new.author_id,
      'task_comment',
      'New comment on ' || t.title,
      left(new.content, 160),
      '/app/projects/' || t.project_id || '?tab=board&task=' || t.id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_task_comment on public.task_comments;
create trigger trg_notify_task_comment
  after insert on public.task_comments
  for each row execute function public.notify_on_task_comment();

-- -----------------------------------------------------------------------------
-- Storage Buckets & Policies
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit)
values (
  'project-files',
  'project-files',
  false,
  52428800
)
on conflict (id) do nothing;

-- Avatars: public read, users manage only their own folder (<user_id>/...)
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_user_upload" on storage.objects;
create policy "avatars_user_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_user_update" on storage.objects;
create policy "avatars_user_update"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_user_delete" on storage.objects;
create policy "avatars_user_delete"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Project files: strictly scoped to team members (<team_id>/<project_id>/<filename>)
drop policy if exists "project_files_member_read" on storage.objects;
create policy "project_files_member_read"
  on storage.objects for select
  using (
    bucket_id = 'project-files'
    and public.is_team_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "project_files_member_insert" on storage.objects;
create policy "project_files_member_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'project-files'
    and public.is_team_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "project_files_member_delete" on storage.objects;
create policy "project_files_member_delete"
  on storage.objects for delete
  using (
    bucket_id = 'project-files'
    and (
      owner = auth.uid()
      or public.is_team_admin_or_owner(((storage.foldername(name))[1])::uuid)
    )
  );

-- -----------------------------------------------------------------------------
-- Supabase Realtime Publication
-- -----------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.task_comments;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.activity_logs;
exception when duplicate_object then null;
end $$;
