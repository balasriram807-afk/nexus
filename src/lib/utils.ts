// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  differenceInCalendarDays,
  format,
  formatDistanceToNow,
  isBefore,
  isToday,
  isTomorrow,
  parseISO,
  startOfDay,
} from 'date-fns'
import type { Project, ProjectHealth, Task } from '../types/database.ts'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getInitials(name?: string | null, email?: string | null): string {
  const source = (name ?? '').trim() || (email ?? '').split('@')[0] || 'U'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function parseDateSafe(value?: string | null): Date | null {
  if (!value) return null
  try {
    const parsed = parseISO(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  } catch {
    return null
  }
}

export function formatShortDate(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return 'No date'
  return format(date, 'MMM d, yyyy')
}

export function formatRelativeDate(value?: string | null): string {
  const date = parseDateSafe(value)
  if (!date) return ''
  return formatDistanceToNow(date, { addSuffix: true })
}

export function formatDueDateLabel(value?: string | null): {
  label: string
  isOverdue: boolean
  isDueSoon: boolean
} {
  const date = parseDateSafe(value)
  if (!date) return { label: 'No deadline', isOverdue: false, isDueSoon: false }

  const today = startOfDay(new Date())
  const target = startOfDay(date)
  const diff = differenceInCalendarDays(target, today)

  if (isBefore(target, today)) {
    return {
      label: diff === -1 ? 'Yesterday' : `${Math.abs(diff)}d overdue`,
      isOverdue: true,
      isDueSoon: false,
    }
  }
  if (isToday(target)) {
    return { label: 'Today', isOverdue: false, isDueSoon: true }
  }
  if (isTomorrow(target)) {
    return { label: 'Tomorrow', isOverdue: false, isDueSoon: true }
  }
  if (diff <= 7) {
    return { label: `In ${diff}d`, isOverdue: false, isDueSoon: true }
  }
  return { label: format(date, 'MMM d'), isOverdue: false, isDueSoon: false }
}

export function isTaskOverdue(task: Pick<Task, 'due_date' | 'status'>): boolean {
  if (task.status === 'done' || !task.due_date) return false
  const date = parseDateSafe(task.due_date)
  if (!date) return false
  return isBefore(startOfDay(date), startOfDay(new Date()))
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / Math.pow(1024, idx)
  return `${val < 10 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`
}

/**
 * Transparent Nexus Pulse Project Health rules:
 * - Completed: project status is 'completed' OR all tasks (>0) are 'done'
 * - Delayed: project due_date has passed with incomplete work, OR 2+ tasks are overdue
 * - At Risk: project due_date is within 7 days with <75% completion, OR 1 task is overdue
 * - Healthy: otherwise
 */
export function computeProjectHealth(
  project: Pick<Project, 'status' | 'due_date'>,
  tasks: Pick<Task, 'status' | 'due_date'>[]
): ProjectHealth {
  const total = tasks.length
  const completed = tasks.filter((t) => t.status === 'done').length
  const overdue = tasks.filter((t) => isTaskOverdue(t)).length
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0

  if (project.status === 'completed' || (total > 0 && completed === total)) {
    return 'completed'
  }

  const today = startOfDay(new Date())
  const due = parseDateSafe(project.due_date)
  const daysToDue = due ? differenceInCalendarDays(startOfDay(due), today) : null

  if ((daysToDue !== null && daysToDue < 0 && progress < 100) || overdue >= 2) {
    return 'delayed'
  }

  if ((daysToDue !== null && daysToDue <= 7 && progress < 75) || overdue === 1) {
    return 'at_risk'
  }

  return 'healthy'
}

export function getPasswordStrength(password: string): {
  score: number
  label: string
  color: string
} {
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1

  if (!password) return { score: 0, label: 'Enter password', color: '#71717A' }
  if (score <= 1) return { score: 1, label: 'Weak', color: '#F87171' }
  if (score === 2) return { score: 2, label: 'Fair', color: '#FBBF24' }
  if (score === 3) return { score: 3, label: 'Good', color: '#38BDF8' }
  if (score === 4) return { score: 4, label: 'Strong', color: '#34D399' }
  return { score: 5, label: 'Excellent', color: '#A78BFA' }
}

export function describeActivityAction(action: string, metadata?: Record<string, unknown>): string {
  const name = typeof metadata?.name === 'string' ? metadata.name : ''
  const title = typeof metadata?.title === 'string' ? metadata.title : ''
  const email = typeof metadata?.email === 'string' ? metadata.email : ''
  const status = typeof metadata?.status === 'string' ? metadata.status.replace(/_/g, ' ') : ''

  switch (action) {
    case 'team.created':
      return `created workspace ${name || ''}`.trim()
    case 'team.updated':
      return `updated workspace settings`
    case 'project.created':
      return `created project ${name || ''}`.trim()
    case 'project.updated':
      return `updated project ${name || ''}`.trim()
    case 'project.archived':
      return `archived project ${name || ''}`.trim()
    case 'project.deleted':
      return `deleted project ${name || ''}`.trim()
    case 'task.created':
      return `created task "${title || 'Untitled'}"`
    case 'task.updated':
      return `updated task "${title || 'Untitled'}"`
    case 'task.status_changed':
      return `moved "${title || 'Task'}" to ${status || 'a new status'}`
    case 'task.assigned':
      return `reassigned task "${title || 'Task'}"`
    case 'task.deleted':
      return `deleted task "${title || 'Untitled'}"`
    case 'comment.created':
      return `commented on "${title || 'a task'}"`
    case 'invitation.created':
      return `invited ${email || 'a member'}`
    case 'invitation.cancelled':
      return `cancelled invitation for ${email || 'a member'}`
    case 'member.joined':
      return `joined the workspace`
    case 'member.role_updated':
      return `updated a member's role`
    case 'member.removed':
      return `removed a member from the workspace`
    case 'document.uploaded':
      return `uploaded file "${name || 'Document'}"`
    case 'document.deleted':
      return `deleted file "${name || 'Document'}"`
    default:
      return action.replace(/[._]/g, ' ')
  }
}

export function avatarColorFromId(id: string): string {
  const palette = [
    'from-violet-600 to-indigo-600',
    'from-purple-600 to-fuchsia-600',
    'from-sky-600 to-indigo-600',
    'from-emerald-600 to-teal-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
  ]
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  return palette[Math.abs(hash) % palette.length]
}

export const ALLOWED_UPLOAD_EXTENSIONS = [
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'txt', 'md', 'csv', 'json', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'zip',
]
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024 // 25 MB client limit
