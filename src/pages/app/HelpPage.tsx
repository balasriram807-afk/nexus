// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { Database, Keyboard, ShieldCheck, Layers } from 'lucide-react'
import { Card } from '@/components/ui/Display'
import { PageTransition } from '@/components/ui/Feedback'
import { SUPABASE_PROJECT_REF } from '@/lib/supabase'

export function HelpPage() {
  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">
          Help & Setup Guide
        </h1>
        <p className="mt-1 text-sm text-nx-muted">
          Quick reference for keyboard shortcuts, Supabase setup, and workspace permissions.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-violet-400" />
            <h2 className="font-display text-base font-semibold text-nx-text">
              Keyboard Shortcuts
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-nx-muted">
            <li className="flex items-center justify-between rounded-lg bg-nx-bg-secondary px-3 py-2">
              <span>Global search</span>
              <kbd className="rounded border border-nx-border bg-nx-card px-2 py-0.5 font-mono text-[10px] text-nx-text">
                Ctrl / ⌘ + K
              </kbd>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-nx-bg-secondary px-3 py-2">
              <span>Close active dialog</span>
              <kbd className="rounded border border-nx-border bg-nx-card px-2 py-0.5 font-mono text-[10px] text-nx-text">
                Esc
              </kbd>
            </li>
          </ul>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-nx-text">
              Supabase Connection
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-nx-muted">
            Connected project reference: <code className="font-mono text-nx-text">{SUPABASE_PROJECT_REF}</code>{' '}
            (South Asia / Mumbai). Apply SQL migrations in <code className="font-mono text-nx-text">supabase/migrations/</code>{' '}
            in order (`001`, `002`, `003`) to enable non-recursive RLS, document uploads, notifications, and favorites.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-base font-semibold text-nx-text">
              Kanban & Real-Time Sync
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-nx-muted">
            Open any project and switch to the Board tab to drag tasks across To Do, In Progress,
            Review, and Done. Status changes save optimistically to PostgreSQL and revert automatically if a request fails.
          </p>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-base font-semibold text-nx-text">
              Security & Email Invites
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-nx-muted">
            Invitation tokens are SHA-256 hashed in PostgreSQL. If you have not configured{' '}
            <code className="font-mono text-nx-text">RESEND_API_KEY</code> in Supabase Edge Functions,
            copy and share the generated invite link manually.
          </p>
        </Card>
      </div>
    </PageTransition>
  )
}
