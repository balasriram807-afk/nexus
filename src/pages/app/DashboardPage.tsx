// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { format, startOfWeek, subDays, isSameDay, parseISO } from 'date-fns'
import {
  FolderKanban,
  Activity,
  CheckSquare,
  CheckCircle2,
  AlertTriangle,
  Users,
  Plus,
  UserPlus,
  Upload,
  ArrowRight,
  Clock,
  Calendar,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts'
import { Button } from '@/components/ui/Button'
import {
  Avatar,
  Card,
  ProjectHealthBadge,
  ProjectStatusBadge,
  TaskPriorityBadge,
} from '@/components/ui/Display'
import {
  AnimatedCounter,
  EmptyState,
  ErrorState,
  PageTransition,
  Skeleton,
} from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { projectService } from '@/services/projectService'
import { taskService } from '@/services/taskService'
import { teamService } from '@/services/teamService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import {
  describeActivityAction,
  formatDueDateLabel,
  formatRelativeDate,
  isTaskOverdue,
} from '@/lib/utils'
import { TASK_STATUS_META, TASK_STATUSES } from '@/types/database'

export function DashboardPage() {
  const { user, profile } = useAuth()
  const { activeTeam, activeTeamId, isAdminOrOwner, isLoading: teamsLoading } = useWorkspace()
  const navigate = useNavigate()

  const projectsQuery = useQuery({
    queryKey: ['projects', activeTeamId, user?.id],
    queryFn: () => projectService.listProjects(activeTeamId!, user?.id),
    enabled: Boolean(activeTeamId),
  })

  const tasksQuery = useQuery({
    queryKey: ['team-tasks', activeTeamId],
    queryFn: () => taskService.listTeamTasks(activeTeamId!),
    enabled: Boolean(activeTeamId),
  })

  const membersQuery = useQuery({
    queryKey: ['team-members', activeTeamId],
    queryFn: () => teamService.listMembers(activeTeamId!),
    enabled: Boolean(activeTeamId),
  })

  const activityQuery = useQuery({
    queryKey: ['activity-logs', activeTeamId],
    queryFn: () => teamService.listActivityLogs(activeTeamId!, 12),
    enabled: Boolean(activeTeamId),
  })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const activities = useMemo(() => activityQuery.data ?? [], [activityQuery.data])

  const stats = useMemo(() => {
    const activeProjects = projects.filter((p) => p.status === 'active').length
    const completedTasks = tasks.filter((t) => t.status === 'done').length
    const overdueTasks = tasks.filter((t) => isTaskOverdue(t)).length
    return {
      totalProjects: projects.length,
      activeProjects,
      totalTasks: tasks.length,
      completedTasks,
      overdueTasks,
      teamMembers: members.length,
    }
  }, [projects, tasks, members])

  const statusDistribution = useMemo(() => {
    return TASK_STATUSES.map((status) => ({
      name: TASK_STATUS_META[status].label,
      value: tasks.filter((t) => t.status === status).length,
      color: TASK_STATUS_META[status].dotColor,
    })).filter((d) => d.value > 0)
  }, [tasks])

  const completionTrend = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 7 }).map((_, i) => {
      const day = subDays(today, 6 - i)
      const created = tasks.filter((t) => {
        try {
          return isSameDay(parseISO(t.created_at), day)
        } catch {
          return false
        }
      }).length
      const done = tasks.filter((t) => {
        if (t.status !== 'done') return false
        try {
          return isSameDay(parseISO(t.updated_at), day)
        } catch {
          return false
        }
      }).length
      return { day: format(day, 'EEE'), created, done }
    })
  }, [tasks])

  const projectProgressChart = useMemo(
    () =>
      projects.slice(0, 6).map((p) => ({
        name: p.name.length > 14 ? `${p.name.slice(0, 14)}…` : p.name,
        progress: p.progress,
      })),
    [projects]
  )

  const upcomingDeadlines = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done' && t.due_date)
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
      .slice(0, 6)
  }, [tasks])

  const firstName = (profile?.full_name || user?.email?.split('@')[0] || 'there').split(' ')[0]
  const todayLabel = format(new Date(), 'EEEE, MMMM d, yyyy')
  const weekStart = format(startOfWeek(new Date()), 'MMM d')

  if (teamsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    )
  }

  if (!activeTeam) {
    return (
      <PageTransition>
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="Welcome to Nexus"
          description="You don’t belong to a workspace yet. Complete onboarding to create your first workspace and launch a project."
          action={
            <Button onClick={() => navigate('/onboarding')} rightIcon={<ArrowRight className="h-4 w-4" />}>
              Launch Onboarding
            </Button>
          }
          className="mt-8 py-20"
        />
      </PageTransition>
    )
  }

  const hasError = projectsQuery.isError || tasksQuery.isError
  const statCards = [
    { label: 'Total Projects', value: stats.totalProjects, icon: FolderKanban, tone: 'text-violet-400', bg: 'bg-violet-500/12 border-violet-500/25' },
    { label: 'Active Projects', value: stats.activeProjects, icon: Activity, tone: 'text-sky-400', bg: 'bg-sky-500/12 border-sky-500/25' },
    { label: 'Total Tasks', value: stats.totalTasks, icon: CheckSquare, tone: 'text-indigo-400', bg: 'bg-indigo-500/12 border-indigo-500/25' },
    { label: 'Completed Tasks', value: stats.completedTasks, icon: CheckCircle2, tone: 'text-emerald-400', bg: 'bg-emerald-500/12 border-emerald-500/25' },
    { label: 'Overdue Tasks', value: stats.overdueTasks, icon: AlertTriangle, tone: 'text-rose-400', bg: 'bg-rose-500/12 border-rose-500/25' },
    { label: 'Team Members', value: stats.teamMembers, icon: Users, tone: 'text-amber-400', bg: 'bg-amber-500/12 border-amber-500/25' },
  ]

  return (
    <PageTransition className="space-y-7">
      {/* Greeting Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-violet-400">
            {activeTeam.name} · {todayLabel}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-nx-text sm:text-3xl">
            Welcome back, {firstName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrOwner && (
            <Button
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => navigate('/app/projects?new=1')}
            >
              New Project
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<CheckSquare className="h-3.5 w-3.5" />}
            onClick={() => navigate('/app/my-tasks?new=1')}
          >
            New Task
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            onClick={() => navigate('/app/teams?invite=1')}
            className="hidden sm:inline-flex"
          >
            Invite
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Upload className="h-3.5 w-3.5" />}
            onClick={() => navigate('/app/documents?upload=1')}
            className="hidden md:inline-flex"
          >
            Upload
          </Button>
        </div>
      </div>

      {hasError && (
        <ErrorState
          description={getFriendlyErrorMessage(projectsQuery.error || tasksQuery.error)}
          onRetry={() => {
            void projectsQuery.refetch()
            void tasksQuery.refetch()
          }}
        />
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-6">
        {statCards.map(({ label, value, icon: Icon, tone, bg }, idx) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: idx * 0.04 }}
            whileHover={{ y: -2 }}
            className="nx-card rounded-2xl p-4"
          >
            <div className="flex items-center justify-between">
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${bg} ${tone}`}>
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-bold text-nx-text">
              <AnimatedCounter value={value} />
            </p>
            <p className="mt-0.5 text-xs text-nx-muted">{label}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Task Activity Trend */}
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-nx-text">
                Task Activity (Last 7 Days)
              </h2>
              <p className="text-xs text-nx-muted">Created vs completed tasks since week of {weekStart}</p>
            </div>
            <Link to="/app/pulse" className="text-xs font-medium text-violet-400 hover:underline">
              Open Pulse
            </Link>
          </div>
          {tasks.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-5 w-5" />}
              title="No task activity yet"
              description="Create tasks inside a project to see real-time creation and completion trends."
              className="py-10"
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={completionTrend}>
                  <defs>
                    <linearGradient id="nxCreatedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="nxDoneGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34D399" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#34D399" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--nx-border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day" stroke="var(--nx-text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="var(--nx-text-muted)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--nx-elevated)',
                      border: '1px solid var(--nx-border)',
                      borderRadius: '12px',
                      color: 'var(--nx-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Area type="monotone" dataKey="created" name="Created" stroke="#8B5CF6" strokeWidth={2} fill="url(#nxCreatedGrad)" />
                  <Area type="monotone" dataKey="done" name="Completed" stroke="#34D399" strokeWidth={2} fill="url(#nxDoneGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Task Status Distribution */}
        <Card>
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-nx-text">
              Status Distribution
            </h2>
            <p className="text-xs text-nx-muted">Current tasks across workflow stages</p>
          </div>
          {statusDistribution.length === 0 ? (
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title="No tasks to chart"
              description="Add tasks to track workflow balance."
              className="py-10"
            />
          ) : (
            <>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={4}
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--nx-elevated)',
                        border: '1px solid var(--nx-border)',
                        borderRadius: '12px',
                        color: 'var(--nx-text)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {statusDistribution.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between rounded-lg bg-nx-bg-secondary px-2.5 py-1.5 text-xs">
                    <span className="flex items-center gap-1.5 text-nx-muted">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                      {entry.name}
                    </span>
                    <span className="font-semibold text-nx-text tabular-nums">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Project Overview & Progress Chart */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-nx-text">Project Overview</h2>
              <p className="text-xs text-nx-muted">Live status, progress, and health</p>
            </div>
            <Link to="/app/projects" className="text-xs font-medium text-violet-400 hover:underline">
              View all
            </Link>
          </div>

          {projects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No projects yet"
              description="Create your first project to start organizing tasks and tracking milestones."
              action={
                isAdminOrOwner ? (
                  <Button size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => navigate('/app/projects?new=1')}>
                    Create Project
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3">
              {projects.slice(0, 5).map((project) => (
                <Link
                  key={project.id}
                  to={`/app/projects/${project.id}`}
                  className="block rounded-xl border border-nx-border bg-nx-bg-secondary/60 p-4 transition-colors hover:border-violet-500/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-nx-text">
                        {project.name}
                      </p>
                      <p className="mt-0.5 text-xs text-nx-muted">
                        {project.completedTasks}/{project.totalTasks} tasks complete
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ProjectStatusBadge status={project.status} />
                      <ProjectHealthBadge health={project.health} />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-nx-elevated">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${project.progress}%` }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-400"
                      />
                    </div>
                    <span className="text-xs font-semibold text-nx-text tabular-nums">
                      {project.progress}%
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-nx-text">
              Project Completion
            </h2>
            <p className="text-xs text-nx-muted">% of tasks marked Done</p>
          </div>
          {projectProgressChart.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No project metrics"
              description="Completion bars appear once projects exist."
              className="py-10"
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgressChart} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <XAxis type="number" domain={[0, 100]} stroke="var(--nx-text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" width={88} stroke="var(--nx-text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(value) => [`${String(value)}%`, 'Completion']}
                    contentStyle={{
                      backgroundColor: 'var(--nx-elevated)',
                      border: '1px solid var(--nx-border)',
                      borderRadius: '12px',
                      color: 'var(--nx-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="progress" fill="#8B5CF6" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Upcoming Deadlines & Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-nx-text">
                Upcoming Deadlines
              </h2>
              <p className="text-xs text-nx-muted">Incomplete tasks ordered by due date</p>
            </div>
            <Link to="/app/calendar" className="text-xs font-medium text-violet-400 hover:underline">
              Calendar
            </Link>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="No upcoming deadlines"
              description="Tasks with due dates will be tracked right here."
              className="py-10"
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingDeadlines.map((task) => {
                const due = formatDueDateLabel(task.due_date)
                return (
                  <Link
                    key={task.id}
                    to={`/app/projects/${task.project_id}?tab=board&task=${task.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-nx-border bg-nx-bg-secondary/50 px-3.5 py-2.5 transition-colors hover:border-violet-500/35"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-nx-text">{task.title}</p>
                      <p className="truncate text-[11px] text-nx-muted">
                        {task.project?.name || 'Project'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <TaskPriorityBadge priority={task.priority} />
                      <span
                        className={
                          due.isOverdue
                            ? 'text-[11px] font-semibold text-rose-400'
                            : due.isDueSoon
                              ? 'text-[11px] font-semibold text-amber-400'
                              : 'text-[11px] text-nx-muted'
                        }
                      >
                        {due.label}
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-nx-text">Recent Activity</h2>
            <p className="text-xs text-nx-muted">Latest updates across your workspace</p>
          </div>
          {activities.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No activity recorded yet"
              description="Workspace actions like creating projects, tasks, and comments appear here automatically."
              className="py-10"
            />
          ) : (
            <ul className="space-y-3">
              {activities.slice(0, 7).map((act) => (
                <li key={act.id} className="flex items-start gap-3">
                  <Avatar
                    src={act.actor?.avatar_url}
                    name={act.actor?.full_name}
                    id={act.actor_id || act.id}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-nx-text/90">
                      <strong className="font-semibold text-nx-text">
                        {act.actor?.full_name || 'Member'}
                      </strong>{' '}
                      {describeActivityAction(act.action, act.metadata)}
                    </p>
                    <p className="text-[11px] text-nx-muted">{formatRelativeDate(act.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageTransition>
  )
}
