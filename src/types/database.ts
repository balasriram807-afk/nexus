// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
export const TEAM_ROLES = ['owner', 'admin', 'member'] as const
export type TeamRole = (typeof TEAM_ROLES)[number]

export const PROJECT_STATUSES = [
  'planning',
  'active',
  'on_hold',
  'completed',
  'archived',
] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export const TASK_STATUSES = ['todo', 'in_progress', 'review', 'done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const NOTIFICATION_TYPES = [
  'task_assigned',
  'task_status_changed',
  'task_comment',
  'task_deadline',
  'project_updated',
  'team_invitation',
  'member_joined',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const INVITATION_STATUSES = [
  'pending',
  'accepted',
  'cancelled',
  'expired',
] as const
export type InvitationStatus = (typeof INVITATION_STATUSES)[number]

export interface Profile {
  id: string
  email: string | null
  full_name: string
  avatar_url: string | null
  bio: string | null
  job_title: string | null
  onboarding_completed: boolean
  onboarding_step: number
  created_at: string
  updated_at: string
}

export interface Team {
  id: string
  name: string
  slug: string | null
  description: string | null
  avatar_url: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface TeamMember {
  id: string
  team_id: string
  user_id: string
  role: TeamRole
  joined_at: string
  profile?: Profile | null
}

export interface TeamWithRole extends Team {
  role: TeamRole
  memberCount?: number
}

export interface Project {
  id: string
  team_id: string
  name: string
  description: string | null
  status: ProjectStatus
  start_date: string | null
  due_date: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface ProjectWithStats extends Project {
  totalTasks: number
  completedTasks: number
  overdueTasks: number
  inProgressTasks: number
  progress: number
  isFavorite?: boolean
  health: ProjectHealth
}

export type ProjectHealth = 'healthy' | 'at_risk' | 'delayed' | 'completed'

export interface Task {
  id: string
  project_id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  assignee_id: string | null
  created_by: string | null
  due_date: string | null
  position: number
  created_at: string
  updated_at: string
}

export interface TaskWithRelations extends Task {
  project?: Pick<Project, 'id' | 'name' | 'team_id' | 'status' | 'due_date'> | null
  assignee?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email'> | null
  creator?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email'> | null
  commentCount?: number
}

export interface TaskComment {
  id: string
  task_id: string
  author_id: string
  content: string
  created_at: string
  updated_at: string
  author?: Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email'> | null
}

export interface ActivityLog {
  id: string
  team_id: string
  project_id: string | null
  task_id: string | null
  actor_id: string | null
  action: string
  entity_type: string
  entity_id: string | null
  metadata: Record<string, unknown>
  created_at: string
  actor?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null
}

export interface TeamInvitation {
  id: string
  team_id: string
  email: string
  role: TeamRole
  status: InvitationStatus
  invited_by: string | null
  expires_at: string
  accepted_at: string | null
  created_at: string
}

export interface CreatedInvitationResult extends TeamInvitation {
  invite_token: string
}

export interface InvitationPreview {
  id: string
  team_id: string
  team_name: string
  email: string
  role: TeamRole
  status: InvitationStatus
  expires_at: string
}

export interface ProjectDocument {
  id: string
  team_id: string
  project_id: string
  uploaded_by: string | null
  name: string
  storage_path: string
  mime_type: string
  size_bytes: number
  created_at: string
  project?: Pick<Project, 'id' | 'name'> | null
  uploader?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null
}

export interface AppNotification {
  id: string
  user_id: string
  team_id: string | null
  actor_id: string | null
  type: NotificationType
  title: string
  body: string
  link_url: string | null
  is_read: boolean
  created_at: string
  actor?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'> | null
}

export interface UserPreferences {
  user_id: string
  theme: 'dark' | 'light' | 'system'
  reduced_motion: boolean
  notify_task_assigned: boolean
  notify_comments: boolean
  notify_status_changes: boolean
  notify_deadlines: boolean
  email_notifications: boolean
  updated_at: string
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; colorClass: string; dotColor: string; description: string }
> = {
  planning: {
    label: 'Planning',
    colorClass: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
    dotColor: '#38BDF8',
    description: 'Scoping goals, milestones, and deliverables',
  },
  active: {
    label: 'Active',
    colorClass: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
    dotColor: '#34D399',
    description: 'Currently in execution',
  },
  on_hold: {
    label: 'On Hold',
    colorClass: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
    dotColor: '#FBBF24',
    description: 'Paused awaiting review or dependencies',
  },
  completed: {
    label: 'Completed',
    colorClass: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
    dotColor: '#A78BFA',
    description: 'All deliverables wrapped up',
  },
  archived: {
    label: 'Archived',
    colorClass: 'bg-zinc-500/12 text-zinc-400 border-zinc-500/25',
    dotColor: '#71717A',
    description: 'Read-only historical record',
  },
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; colorClass: string; dotColor: string; columnTint: string }
> = {
  todo: {
    label: 'To Do',
    colorClass: 'bg-zinc-500/12 text-zinc-400 border-zinc-500/25',
    dotColor: '#94A3B8',
    columnTint: 'from-slate-500/10 to-transparent',
  },
  in_progress: {
    label: 'In Progress',
    colorClass: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
    dotColor: '#8B5CF6',
    columnTint: 'from-violet-500/12 to-transparent',
  },
  review: {
    label: 'Review',
    colorClass: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
    dotColor: '#FBBF24',
    columnTint: 'from-amber-500/10 to-transparent',
  },
  done: {
    label: 'Done',
    colorClass: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
    dotColor: '#34D399',
    columnTint: 'from-emerald-500/10 to-transparent',
  },
}

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; colorClass: string; dotColor: string; rank: number }
> = {
  low: {
    label: 'Low',
    colorClass: 'bg-slate-500/12 text-slate-400 border-slate-500/25',
    dotColor: '#94A3B8',
    rank: 1,
  },
  medium: {
    label: 'Medium',
    colorClass: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
    dotColor: '#38BDF8',
    rank: 2,
  },
  high: {
    label: 'High',
    colorClass: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
    dotColor: '#FBBF24',
    rank: 3,
  },
  urgent: {
    label: 'Urgent',
    colorClass: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
    dotColor: '#F87171',
    rank: 4,
  },
}

export const ROLE_META: Record<
  TeamRole,
  { label: string; colorClass: string; description: string }
> = {
  owner: {
    label: 'Owner',
    colorClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    description: 'Full control over workspace, members, projects, and deletion',
  },
  admin: {
    label: 'Admin',
    colorClass: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
    description: 'Manage projects, tasks, invitations, and member roles',
  },
  member: {
    label: 'Member',
    colorClass: 'bg-zinc-500/12 text-zinc-400 border-zinc-500/25',
    description: 'View projects, create and update tasks, collaborate & comment',
  },
}
