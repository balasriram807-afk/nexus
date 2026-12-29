// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FolderKanban,
  GitBranch,
  Layers,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  Zap,
  Menu,
  X,
} from 'lucide-react'
import { NexusLogo } from '@/components/ui/NexusLogo'
import { ownership } from '@/lib/ownership'
import { Button } from '@/components/ui/Button'
import { useTheme } from '@/contexts/ThemeContext'
import { useAuth } from '@/contexts/AuthContext'
import { appConfig } from '@/lib/supabase'

const FEATURES = [
  {
    icon: FolderKanban,
    title: 'Project Management',
    description:
      'Plan initiatives with clear milestones, statuses, timelines, grid and list views, and live task completion rollups.',
  },
  {
    icon: Layers,
    title: 'Interactive Kanban Workflow',
    description:
      'Drag tasks effortlessly across To Do, In Progress, Review, and Done columns with instant database persistence and optimistic updates.',
  },
  {
    icon: CheckCircle2,
    title: 'Structured Task Tracking',
    description:
      'Assign owners, set priorities from Low to Urgent, track deadlines, and filter your personal workload in My Tasks.',
  },
  {
    icon: MessageSquare,
    title: 'Team Collaboration',
    description:
      'Comment directly inside tasks, follow workspace activity feeds, and manage teams with Owner, Admin, and Member permissions.',
  },
  {
    icon: BarChart3,
    title: 'Nexus Pulse Analytics',
    description:
      'Monitor transparent project health rules, workload balance, status distributions, and weekly completion trends from real data.',
  },
  {
    icon: Zap,
    title: 'Real-Time Updates',
    description:
      'Powered by Supabase Realtime and Row Level Security so notifications, assignments, and updates stay synchronized and private.',
  },
]

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create your workspace',
    description:
      'Sign up, personalize your profile, and launch a dedicated workspace for your team, class project, or organization.',
  },
  {
    step: '02',
    title: 'Organize projects & tasks',
    description:
      'Spin up projects, define timelines, break deliverables into prioritized tasks, and assign teammates across the board.',
  },
  {
    step: '03',
    title: 'Collaborate & track progress',
    description:
      'Move work forward on Kanban boards, discuss decisions in comments, share files, and watch real metrics update in Nexus Pulse.',
  },
]

const PARTICLES = [
  { left: '12%', top: '20%', size: 4, delay: 0 },
  { left: '26%', top: '65%', size: 3, delay: 1.2 },
  { left: '72%', top: '22%', size: 5, delay: 0.6 },
  { left: '84%', top: '58%', size: 3, delay: 1.9 },
  { left: '48%', top: '14%', size: 3, delay: 2.3 },
  { left: '62%', top: '76%', size: 4, delay: 0.9 },
]

export function LandingPage() {
  const { theme, toggleTheme } = useTheme()
  const { user } = useAuth()
  const [mobileMenu, setMobileMenu] = useState(false)
  const [previewTab, setPreviewTab] = useState<'overview' | 'board' | 'pulse'>('overview')

  return (
    <div className="min-h-screen bg-nx-bg text-nx-text">
      {/* Header */}
      <header className="nx-glass sticky top-0 z-40 border-b border-nx-border/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <NexusLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-nx-muted md:flex">
            <a href="#features" className="transition-colors hover:text-nx-text">
              Features
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-nx-text">
              How it works
            </a>
            <a href="#preview" className="transition-colors hover:text-nx-text">
              Preview
            </a>
            <a href="#security" className="transition-colors hover:text-nx-text">
              Security
            </a>
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to="/app">
                <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Open Workspace
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-muted"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenu((p) => !p)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-nx-border bg-nx-card text-nx-text"
              aria-label="Toggle navigation menu"
            >
              {mobileMenu ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="border-t border-nx-border bg-nx-bg-secondary px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-nx-muted">
              <a href="#features" onClick={() => setMobileMenu(false)} className="hover:text-nx-text">
                Features
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="hover:text-nx-text">
                How it works
              </a>
              <a href="#preview" onClick={() => setMobileMenu(false)} className="hover:text-nx-text">
                Preview
              </a>
              <div className="mt-2 flex gap-2">
                <Link to="/login" className="flex-1">
                  <Button variant="secondary" className="w-full" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/register" className="flex-1">
                  <Button className="w-full" size="sm">
                    Get Started
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-28 lg:px-8">
        {/* Ambient backgrounds & subtle floating particles */}
        <div
          className="nx-ambient-blob pointer-events-none absolute -top-20 left-1/4 h-[420px] w-[420px] rounded-full bg-violet-600/18 blur-[130px]"
          aria-hidden="true"
        />
        <div
          className="nx-ambient-blob-alt pointer-events-none absolute top-24 right-1/5 h-[360px] w-[360px] rounded-full bg-indigo-500/14 blur-[120px]"
          aria-hidden="true"
        />
        {PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            aria-hidden="true"
            animate={{ y: [-8, 8, -8], opacity: [0.25, 0.7, 0.25] }}
            transition={{ duration: 6 + idx, repeat: Infinity, ease: 'easeInOut', delay: p.delay }}
            style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
            className="pointer-events-none absolute rounded-full bg-violet-400/70"
          />
        ))}

        <div className="relative z-10 mx-auto max-w-5xl text-center">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="font-mono text-xs font-medium tracking-[0.2em] text-violet-400 uppercase"
          >
            Bring Your Team Into Focus
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.06 }}
            className="mx-auto mt-5 max-w-4xl font-display text-4xl leading-[1.08] font-extrabold tracking-tight text-nx-text sm:text-6xl lg:text-[64px]"
          >
            Your Team. Your Projects. One Connected Workspace.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.14 }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-nx-muted sm:text-lg"
          >
            Nexus brings projects, tasks, Kanban workflows, team collaboration, and transparent
            productivity insights together in one modern SaaS workspace backed by Supabase.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.22 }}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <Link to={user ? '/app' : '/register'} className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full sm:w-auto"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {user ? 'Go to Workspace' : 'Get Started Free'}
              </Button>
            </Link>
            <a href="#features" className="w-full sm:w-auto">
              <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                Explore Features
              </Button>
            </a>
          </motion.div>
        </div>

        {/* Interactive Product Preview */}
        <motion.div
          id="preview"
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mx-auto mt-16 max-w-6xl"
        >
          <div className="nx-card-elevated overflow-hidden rounded-2xl border border-nx-border">
            {/* Mock Browser Bar */}
            <div className="flex items-center justify-between border-b border-nx-border bg-nx-bg-secondary px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <span className="font-mono text-[11px] text-nx-muted">
                Nexus Workspace · Interface Preview
              </span>
              <span className="text-[11px] font-medium text-violet-400">Live UI Layout</span>
            </div>

            <div className="grid gap-0 bg-nx-bg lg:grid-cols-[210px_1fr]">
              {/* Preview sidebar */}
              <div className="border-b border-nx-border bg-nx-bg-secondary/70 p-4 lg:border-r lg:border-b-0">
                <div className="mb-4 hidden lg:block">
                  <NexusLogo size="sm" />
                </div>
                <div className="flex gap-1.5 overflow-x-auto text-xs lg:flex-col lg:gap-1" role="tablist" aria-label="Interface preview views">
                  {[
                    { id: 'overview' as const, label: 'Overview' },
                    { id: 'board' as const, label: 'Kanban Board' },
                    { id: 'pulse' as const, label: 'Nexus Pulse' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={previewTab === item.id}
                      onClick={() => setPreviewTab(item.id)}
                      className={
                        previewTab === item.id
                          ? 'shrink-0 rounded-lg border border-violet-500/30 bg-violet-500/14 px-3 py-2 text-left font-medium text-nx-text transition-colors'
                          : 'shrink-0 rounded-lg border border-transparent px-3 py-2 text-left text-nx-muted transition-colors hover:bg-nx-card hover:text-nx-text'
                      }
                    >
                      {item.label}
                    </button>
                  ))}
                  {['Calendar', 'Documents', 'Settings'].map((label) => (
                    <span key={label} className="hidden rounded-lg px-3 py-2 text-nx-muted/70 lg:block">
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Preview body */}
              <div className="space-y-5 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold text-nx-text">
                      {previewTab === 'overview'
                        ? 'Workspace Overview'
                        : previewTab === 'board'
                          ? 'Interactive Kanban Workflow'
                          : 'Nexus Pulse Health Rules'}
                    </p>
                    <p className="text-xs text-nx-muted">
                      Interactive UI preview — live app reads your PostgreSQL records
                    </p>
                  </div>
                  <span className="rounded-lg border border-violet-500/30 bg-violet-500/12 px-3 py-1.5 text-xs font-medium text-violet-400">
                    RLS Protected
                  </span>
                </div>

                <AnimatePresence mode="wait">
                  {previewTab === 'overview' && (
                    <motion.div
                      key="preview-overview"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-4"
                    >
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                          { label: 'Projects', val: 'Board & List', tone: 'text-violet-400' },
                          { label: 'Kanban', val: 'Drag & Drop', tone: 'text-emerald-400' },
                          { label: 'RBAC', val: 'RLS Secured', tone: 'text-sky-400' },
                          { label: 'Updates', val: 'Realtime', tone: 'text-amber-400' },
                        ].map((card) => (
                          <div key={card.label} className="rounded-xl border border-nx-border bg-nx-card p-3.5">
                            <p className="text-[11px] text-nx-muted">{card.label}</p>
                            <p className={`mt-1 font-display text-sm font-bold ${card.tone}`}>{card.val}</p>
                          </div>
                        ))}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        {[
                          { col: 'To Do', dot: '#94A3B8', items: ['Define launch milestones', 'Review storage policies'] },
                          { col: 'In Progress', dot: '#8B5CF6', items: ['Implement board drag-and-drop', 'Sync team invitations'] },
                          { col: 'Done', dot: '#34D399', items: ['Configure Supabase Auth', 'Verify schema migrations'] },
                        ].map((lane) => (
                          <div key={lane.col} className="rounded-xl border border-nx-border bg-nx-bg-secondary/80 p-3">
                            <div className="mb-2.5 flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lane.dot }} />
                              <span className="text-xs font-semibold text-nx-text">{lane.col}</span>
                            </div>
                            <div className="space-y-2">
                              {lane.items.map((title) => (
                                <div key={title} className="rounded-lg border border-nx-border bg-nx-card p-2.5 text-xs text-nx-text/90">
                                  {title}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {previewTab === 'board' && (
                    <motion.div
                      key="preview-board"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="grid gap-3 sm:grid-cols-4"
                    >
                      {[
                        { col: 'To Do', dot: '#94A3B8', card: 'Write release checklist', tag: 'Medium' },
                        { col: 'In Progress', dot: '#8B5CF6', card: 'Wire Realtime task channel', tag: 'High' },
                        { col: 'Review', dot: '#FBBF24', card: 'Audit RLS helper policies', tag: 'Urgent' },
                        { col: 'Done', dot: '#34D399', card: 'Ship dark & light themes', tag: 'Low' },
                      ].map((lane) => (
                        <div key={lane.col} className="rounded-xl border border-nx-border bg-nx-bg-secondary/80 p-3">
                          <div className="mb-2.5 flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lane.dot }} />
                            <span className="text-xs font-semibold text-nx-text">{lane.col}</span>
                          </div>
                          <div className="space-y-2 rounded-lg border border-nx-border bg-nx-card p-3 transition-colors hover:border-violet-500/40">
                            <p className="text-xs font-medium text-nx-text">{lane.card}</p>
                            <span className="inline-block rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-400">
                              {lane.tag}
                            </span>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}

                  {previewTab === 'pulse' && (
                    <motion.div
                      key="preview-pulse"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="grid gap-3 sm:grid-cols-3"
                    >
                      {[
                        { label: 'Healthy', rule: 'On schedule with no overdue tasks', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' },
                        { label: 'At Risk', rule: 'Due within 7 days & <75% complete, or 1 overdue task', tone: 'border-amber-500/30 bg-amber-500/10 text-amber-400' },
                        { label: 'Delayed', rule: 'Past deadline with open work, or 2+ overdue tasks', tone: 'border-rose-500/30 bg-rose-500/10 text-rose-400' },
                      ].map((item) => (
                        <div key={item.label} className={`rounded-xl border p-4 ${item.tone}`}>
                          <p className="font-display text-sm font-bold">{item.label}</p>
                          <p className="mt-1.5 text-xs leading-relaxed text-nx-muted">{item.rule}</p>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="border-t border-nx-border bg-nx-bg-secondary/40 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-xs font-medium tracking-widest text-violet-400 uppercase">
              Capabilities
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-nx-text sm:text-4xl">
              Everything modern teams need to ship with clarity
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-nx-muted sm:text-base">
              Built from the ground up as a real, database-connected application — not a static mockup.
            </p>
          </div>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }, idx) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                className="nx-card group rounded-2xl p-6 transition-colors hover:border-violet-500/40"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-violet-500/25 bg-violet-500/10 text-violet-400 transition-transform duration-200 group-hover:scale-105">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-semibold text-nx-text">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-nx-muted">{description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-xs font-medium tracking-widest text-violet-400 uppercase">
              Workflow
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold text-nx-text sm:text-4xl">
              From signup to full visibility in three steps
            </h2>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="nx-card rounded-2xl p-6"
              >
                <span className="font-mono text-xs font-semibold text-violet-400">{item.step}</span>
                <h3 className="mt-3 font-display text-lg font-semibold text-nx-text">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-nx-muted">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Security strip */}
      <section id="security" className="border-t border-nx-border bg-nx-bg-secondary/40 px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: 'Row Level Security',
              text: 'Every table and storage bucket enforces team membership and roles inside PostgreSQL.',
            },
            {
              icon: Users,
              title: 'Hashed Invite Tokens',
              text: 'Invitation tokens are SHA-256 hashed in PostgreSQL and never exposed through public queries.',
            },
            {
              icon: GitBranch,
              title: 'Clean TypeScript Stack',
              text: 'React 19, Vite, Tailwind CSS, Motion, TanStack Query, Zod, Recharts, and Supabase.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3.5 rounded-2xl border border-nx-border bg-nx-card p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-sm font-semibold text-nx-text">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-nx-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-br from-violet-100/90 via-white to-indigo-100/80 px-6 py-14 text-center shadow-lg dark:from-violet-950/60 dark:via-nx-card dark:to-indigo-950/50 dark:shadow-none sm:px-12">
          <h2 className="font-display text-3xl font-bold text-nx-text sm:text-4xl">
            Ready to bring your team into focus?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-nx-muted sm:text-base">
            Create your workspace, launch your first project, and manage every milestone in one
            connected home.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={user ? '/app' : '/register'}>
              <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                {user ? 'Open Dashboard' : 'Create Your Workspace'}
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="lg">
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-nx-border bg-nx-bg-secondary/60 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <NexusLogo size="md" />
            <p className="max-w-sm text-xs leading-relaxed text-nx-muted">
              Work Connected. Progress Visible. A modern project management and team collaboration
              platform built with React, TypeScript, and Supabase.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-nx-text uppercase">Product</h3>
            <ul className="mt-3 space-y-2 text-xs text-nx-muted">
              <li>
                <a href="#features" className="hover:text-nx-text">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-nx-text">
                  How it works
                </a>
              </li>
              <li>
                <Link to="/register" className="hover:text-nx-text">
                  Get Started
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-nx-text">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold tracking-wider text-nx-text uppercase">Company</h3>
            <ul className="mt-3 space-y-2 text-xs text-nx-muted">
              <li>
                <Link to="/about" className="hover:text-nx-text">
                  About
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-nx-text">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-nx-text">
                  Privacy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-nx-text">
                  Terms
                </Link>
              </li>
              {appConfig.githubUrl && (
                <li>
                  <a
                    href={appConfig.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-nx-text"
                  >
                    <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.06 11.06 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                    </svg>
                    GitHub
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-nx-border pt-6 text-xs text-nx-muted sm:flex-row">
          <p>
            © {ownership.year} Nexus. Designed and built by{' '}
            <a
              href={ownership.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-nx-text hover:underline"
            >
              {ownership.handle}
            </a>
            . All rights reserved.
          </p>
          <p>Work Connected. Progress Visible.</p>
        </div>
      </footer>
    </div>
  )
}
