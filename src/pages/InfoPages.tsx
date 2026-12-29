// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail, ShieldCheck, FileText, Info } from 'lucide-react'
import { NexusLogo } from '@/components/ui/NexusLogo'
import { ownership } from '@/lib/ownership'
import { appConfig } from '@/lib/supabase'

function InfoPageLayout({
  title,
  icon: Icon,
  children,
}: {
  title: string
  icon: typeof Info
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-nx-bg px-4 py-10 text-nx-text sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between">
          <Link to="/">
            <NexusLogo size="sm" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-nx-muted hover:text-nx-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
        </div>

        <article className="nx-card space-y-6 rounded-2xl p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-400">
              <Icon className="h-5 w-5" />
            </span>
            <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">{title}</h1>
          </div>
          <div className="space-y-4 text-sm leading-relaxed text-nx-muted">{children}</div>
        </article>
      </div>
    </div>
  )
}

export function AboutPage() {
  return (
    <InfoPageLayout title="About Nexus" icon={Info}>
      <p>
        Nexus is a project management and team collaboration platform built to bring teams into
        focus. It combines project tracking, interactive Kanban boards, real-time notifications,
        document sharing, and transparent health analytics in a single workspace.
      </p>
      <p>
        The application is built with React, Vite, TypeScript, Tailwind CSS, Motion for React,
        TanStack Query, Recharts, and Supabase PostgreSQL with Row Level Security.
      </p>
      <p>
        Nexus was designed and built by{' '}
        <a
          href={ownership.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-violet-400 hover:underline"
        >
          {ownership.handle}
        </a>
        . © {ownership.year}. All rights reserved.
      </p>
    </InfoPageLayout>
  )
}

export function ContactPage() {
  return (
    <InfoPageLayout title="Contact" icon={Mail}>
      <p>
        For support, setup questions, or feedback about your Nexus deployment, reach out using the
        configured support address below.
      </p>
      <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4 text-nx-text">
        {appConfig.supportEmail ? (
          <a href={`mailto:${appConfig.supportEmail}`} className="font-medium text-violet-400 hover:underline">
            {appConfig.supportEmail}
          </a>
        ) : (
          <p className="text-xs text-nx-muted">
            No support email configured yet. Set <code className="font-mono text-nx-text">VITE_SUPPORT_EMAIL</code> in your environment file to display your contact address here.
          </p>
        )}
      </div>
    </InfoPageLayout>
  )
}

export function PrivacyPage() {
  return (
    <InfoPageLayout title="Privacy Policy" icon={ShieldCheck}>
      <p>
        Nexus stores workspace data — including profiles, teams, projects, tasks, comments,
        notifications, and uploaded project files — inside your configured Supabase project.
      </p>
      <p>
        Access is restricted using PostgreSQL Row Level Security policies and private Supabase
        Storage bucket rules so only authorized workspace members can read or modify team records.
      </p>
      <p>
        Theme and reduced-motion preferences are stored locally in your browser and optionally
        synced to your profile preferences when the corresponding migration is enabled.
      </p>
    </InfoPageLayout>
  )
}

export function TermsPage() {
  return (
    <InfoPageLayout title="Terms of Service" icon={FileText}>
      <p>
        By creating an account or joining a Nexus workspace, you agree to use the platform
        responsibly, respect workspace member permissions, and avoid uploading malicious or
        unauthorized files.
      </p>
      <p>
        Workspace owners are responsible for managing member invitations, roles, and project
        retention within their organization&apos;s Supabase database.
      </p>
    </InfoPageLayout>
  )
}
