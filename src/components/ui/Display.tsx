// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn, getInitials, avatarColorFromId } from '@/lib/utils'
import {
  PROJECT_STATUS_META,
  ROLE_META,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  type ProjectHealth,
  type ProjectStatus,
  type TaskPriority,
  type TaskStatus,
  type TeamRole,
} from '@/types/database'
import { AlertTriangle, CheckCircle2, Clock, Flame, ShieldAlert } from 'lucide-react'

export function Badge({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap',
        className
      )}
    >
      {children}
    </span>
  )
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const meta = PROJECT_STATUS_META[status]
  return (
    <Badge className={meta.colorClass}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.dotColor }}
        aria-hidden="true"
      />
      {meta.label}
    </Badge>
  )
}

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const meta = TASK_STATUS_META[status]
  return (
    <Badge className={meta.colorClass}>
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.dotColor }}
        aria-hidden="true"
      />
      {meta.label}
    </Badge>
  )
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const meta = TASK_PRIORITY_META[priority]
  return (
    <Badge className={meta.colorClass}>
      {priority === 'urgent' ? (
        <Flame className="h-3 w-3" aria-hidden="true" />
      ) : (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: meta.dotColor }}
          aria-hidden="true"
        />
      )}
      {meta.label}
    </Badge>
  )
}

export function RoleBadge({ role }: { role: TeamRole }) {
  const meta = ROLE_META[role]
  return <Badge className={meta.colorClass}>{meta.label}</Badge>
}

export function ProjectHealthBadge({ health }: { health: ProjectHealth }) {
  if (health === 'completed') {
    return (
      <Badge className="border-violet-500/30 bg-violet-500/12 text-violet-400">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Completed
      </Badge>
    )
  }
  if (health === 'delayed') {
    return (
      <Badge className="border-rose-500/30 bg-rose-500/12 text-rose-400">
        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
        Delayed
      </Badge>
    )
  }
  if (health === 'at_risk') {
    return (
      <Badge className="border-amber-500/30 bg-amber-500/12 text-amber-400">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        At Risk
      </Badge>
    )
  }
  return (
    <Badge className="border-emerald-500/30 bg-emerald-500/12 text-emerald-400">
      <Clock className="h-3 w-3" aria-hidden="true" />
      Healthy
    </Badge>
  )
}

interface AvatarProps {
  src?: string | null
  name?: string | null
  email?: string | null
  id?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const AVATAR_SIZE = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
}

export function Avatar({ src, name, email, id = 'default', size = 'md', className }: AvatarProps) {
  const initials = getInitials(name, email)
  if (src) {
    return (
      <img
        src={src}
        alt={name || email || 'User avatar'}
        className={cn(
          'shrink-0 rounded-full border border-nx-border object-cover',
          AVATAR_SIZE[size],
          className
        )}
      />
    )
  }
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br font-semibold text-white select-none',
        avatarColorFromId(id),
        AVATAR_SIZE[size],
        className
      )}
      aria-label={name || email || 'User avatar'}
    >
      {initials}
    </span>
  )
}

export function Card({
  children,
  className,
  interactive = false,
  onClick,
}: {
  children: ReactNode
  className?: string
  interactive?: boolean
  onClick?: () => void
}) {
  if (interactive) {
    return (
      <motion.div
        whileHover={{ y: -2 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        onClick={onClick}
        className={cn(
          'nx-card rounded-2xl p-5 transition-colors hover:border-violet-500/35',
          onClick && 'cursor-pointer',
          className
        )}
      >
        {children}
      </motion.div>
    )
  }
  return <div className={cn('nx-card rounded-2xl p-5', className)}>{children}</div>
}
