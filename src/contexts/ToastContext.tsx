// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface ToastMessage {
  id: string
  title: string
  description?: string
  variant: ToastVariant
  duration?: number
}

interface ToastContextValue {
  toast: (options: Omit<ToastMessage, 'id' | 'variant'> & { variant?: ToastVariant }) => void
  success: (title: string, description?: string) => void
  error: (title: string, description?: string) => void
  warning: (title: string, description?: string) => void
  info: (title: string, description?: string) => void
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const VARIANT_CONFIG: Record<
  ToastVariant,
  { icon: typeof CheckCircle2; accent: string; border: string }
> = {
  success: {
    icon: CheckCircle2,
    accent: 'text-emerald-400',
    border: 'border-emerald-500/30',
  },
  error: {
    icon: AlertCircle,
    accent: 'text-rose-400',
    border: 'border-rose-500/30',
  },
  warning: {
    icon: AlertTriangle,
    accent: 'text-amber-400',
    border: 'border-amber-500/30',
  },
  info: {
    icon: Info,
    accent: 'text-violet-400',
    border: 'border-violet-500/30',
  },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    ({
      title,
      description,
      variant = 'info',
      duration = 4200,
    }: Omit<ToastMessage, 'id' | 'variant'> & { variant?: ToastVariant }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev.slice(-4), { id, title, description, variant, duration }])
      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration)
      }
    },
    [dismiss]
  )

  const value: ToastContextValue = {
    toast: push,
    success: (title, description) => push({ title, description, variant: 'success' }),
    error: (title, description) => push({ title, description, variant: 'error', duration: 6000 }),
    warning: (title, description) => push({ title, description, variant: 'warning' }),
    info: (title, description) => push({ title, description, variant: 'info' }),
    dismiss,
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((item) => {
            const cfg = VARIANT_CONFIG[item.variant]
            const Icon = cfg.icon
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, x: 40, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className={cn(
                  'pointer-events-auto nx-glass flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl',
                  cfg.border
                )}
                role="status"
              >
                <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', cfg.accent)} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-nx-text">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-nx-muted">
                      {item.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="rounded-lg p-1 text-nx-muted transition-colors hover:bg-nx-elevated hover:text-nx-text"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
