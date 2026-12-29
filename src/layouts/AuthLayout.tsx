// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Sun, Moon, ShieldCheck, Zap, BarChart3 } from 'lucide-react'
import { NexusLogo } from '@/components/ui/NexusLogo'
import { ownership } from '@/lib/ownership'
import { useTheme } from '@/contexts/ThemeContext'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const { theme, toggleTheme } = useTheme()

  return (
    <div className="relative flex min-h-screen flex-col bg-nx-bg text-nx-text lg:flex-row">
      {/* Left Brand Panel (desktop) */}
      <div className="relative hidden overflow-hidden border-r border-nx-border bg-nx-bg-secondary lg:flex lg:w-[46%] lg:flex-col lg:justify-between lg:p-12">
        <div
          className="nx-ambient-blob pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-violet-600/20 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="nx-ambient-blob-alt pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-indigo-600/18 blur-[100px]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" aria-label="Back to Nexus home">
            <NexusLogo size="md" />
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-md space-y-6"
        >
          <p className="font-mono text-xs font-medium tracking-widest text-violet-400 uppercase">
            Work Connected. Progress Visible.
          </p>
          <h2 className="font-display text-4xl leading-tight font-bold text-nx-text">
            Bring your team into focus.
          </h2>
          <p className="text-sm leading-relaxed text-nx-muted">
            Organize projects, move tasks across real-time Kanban boards, collaborate in context,
            and track team health with Nexus Pulse — all secured by PostgreSQL Row Level Security.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: Zap, text: 'Real-time Kanban boards & activity updates' },
              { icon: BarChart3, text: 'Transparent Nexus Pulse health analytics' },
              { icon: ShieldCheck, text: 'Database-enforced role-based access control' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-nx-text/90">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/25 bg-violet-500/10 text-violet-400">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </motion.div>

        <p className="relative z-10 text-xs text-nx-muted">
          Nexus · © {ownership.year} {ownership.handle}
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="relative flex flex-1 flex-col">
        <div className="flex items-center justify-between px-6 py-5 lg:justify-end">
          <Link to="/" className="lg:hidden" aria-label="Back to Nexus home">
            <NexusLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-12 sm:px-10">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md space-y-6"
          >
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">{title}</h1>
              <p className="text-sm text-nx-muted">{subtitle}</p>
            </div>

            <div className="nx-card rounded-2xl p-6 sm:p-7">{children}</div>

            {footer && <div className="text-center text-sm text-nx-muted">{footer}</div>}
          </motion.div>
        </div>
      </div>
    </div>
  )
}
