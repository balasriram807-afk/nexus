// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { AlertCircle, Database, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { SUPABASE_PROJECT_REF } from '@/lib/supabase'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('nx-skeleton rounded-xl', className)} aria-hidden="true" />
}

export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const start = display
    const end = value
    if (start === end) return

    const duration = 520
    const startTime = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const elapsed = Math.min((now - startTime) / duration, 1)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      setDisplay(Math.round(start + (end - start) * eased))
      if (elapsed < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  )
}

export function ProgressRing({
  value,
  size = 76,
  strokeWidth = 7,
  color = '#8B5CF6',
  label,
}: {
  value: number
  size?: number
  strokeWidth?: number
  color?: string
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (clamped / 100) * circumference

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--nx-elevated)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-sm font-bold text-nx-text tabular-nums">{clamped}%</span>
        {label && <span className="text-[9px] text-nx-muted">{label}</span>}
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-nx-border bg-nx-card/40 px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-500/25 bg-violet-500/10 text-violet-400">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-nx-text">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-nx-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </motion.div>
  )
}

export function ErrorState({
  title = 'Unable to load data',
  description,
  onRetry,
  className,
}: {
  title?: string
  description: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/5 px-6 py-10 text-center',
        className
      )}
      role="alert"
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/12 text-rose-400">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-base font-semibold text-nx-text">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-nx-muted">{description}</p>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          Try again
        </Button>
      )}
    </div>
  )
}

export function SupabaseSetupBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-amber-500/30 bg-amber-500/8 text-left',
        compact ? 'p-3.5' : 'p-5'
      )}
      role="status"
    >
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-nx-text">
            Supabase environment variables required
          </p>
          <p className="text-xs leading-relaxed text-nx-muted">
            Create a <code className="rounded bg-nx-elevated px-1.5 py-0.5 font-mono text-[11px] text-nx-text">.env</code> file
            from <code className="rounded bg-nx-elevated px-1.5 py-0.5 font-mono text-[11px] text-nx-text">.env.example</code> and
            add <code className="font-mono text-[11px] text-amber-300">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-[11px] text-amber-300">VITE_SUPABASE_ANON_KEY</code> from
            your Nexus Supabase project (<code className="font-mono text-[11px]">{SUPABASE_PROJECT_REF}</code>).
            No fake authentication or mock metrics are used.
          </p>
        </div>
      </div>
    </div>
  )
}
