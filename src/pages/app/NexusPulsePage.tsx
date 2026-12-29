// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format, isSameDay, parseISO, subDays } from 'date-fns'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { Activity, AlertTriangle, Info, Scale } from 'lucide-react'
import { Avatar, Card, ProjectHealthBadge } from '@/components/ui/Display'
import {
  EmptyState,
  PageTransition,
  ProgressRing,
  Skeleton,
} from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { projectService } from '@/services/projectService'
import { taskService } from '@/services/taskService'
import { teamService } from '@/services/teamService'
import { describeActivityAction, formatRelativeDate, isTaskOverdue } from '@/lib/utils'
import { TASK_STATUSES, TASK_STATUS_META } from '@/types/database'

export function NexusPulsePage() {
  const { user } = useAuth()
  const { activeTeam, activeTeamId } = useWorkspace()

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
    queryFn: () => teamService.listActivityLogs(activeTeamId!, 15),
    enabled: Boolean(activeTeamId),
  })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const activities = useMemo(() => activityQuery.data ?? [], [activityQuery.data])

  const metrics = useMemo(() => {
    const totalTasks = tasks.length
    const completed = tasks.filter((t) => t.status === 'done').length
    const overdue = tasks.filter((t) => isTaskOverdue(t)).length
    const active = tasks.filter((t) => t.status === 'in_progress' || t.status === 'review').length
    const completionRate = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0
    const avgProjectProgress =
      projects.length > 0
        ? Math.round(projects.reduce((acc, p) => acc + p.progress, 0) / projects.length)
        : 0
    const healthyCount = projects.filter((p) => p.health === 'healthy' || p.health === 'completed').length
    const atRiskCount = projects.filter((p) => p.health === 'at_risk').length
    const delayedCount = projects.filter((p) => p.health === 'delayed').length

    return {
      totalTasks,
      completed,
      overdue,
      active,
      completionRate,
      avgProjectProgress,
      healthyCount,
      atRiskCount,
      delayedCount,
    }
  }, [projects, tasks])

  const weeklyCompletions = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 7 }).map((_, i) => {
      const day = subDays(today, 6 - i)
      const count = tasks.filter((t) => {
        if (t.status !== 'done') return false
        try {
          return isSameDay(parseISO(t.updated_at), day)
        } catch {
          return false
        }
      }).length
      return { day: format(day, 'MMM d'), completed: count }
    })
  }, [tasks])

  const statusData = useMemo(
    () =>
      TASK_STATUSES.map((s) => ({
        name: TASK_STATUS_META[s].label,
        value: tasks.filter((t) => t.status === s).length,
        color: TASK_STATUS_META[s].dotColor,
      })).filter((item) => item.value > 0),
    [tasks]
  )

  const workload = useMemo(() => {
    const activeTasks = tasks.filter((t) => t.status !== 'done')
    const unassigned = activeTasks.filter((t) => !t.assignee_id).length
    const perMember = members.map((m) => ({
      id: m.user_id,
      name: m.profile?.full_name || m.profile?.email || 'Member',
      avatar: m.profile?.avatar_url,
      openTasks: activeTasks.filter((t) => t.assignee_id === m.user_id).length,
      doneTasks: tasks.filter((t) => t.assignee_id === m.user_id && t.status === 'done').length,
    }))
    const counts = perMember.map((p) => p.openTasks)
    const max = counts.length ? Math.max(...counts) : 0
    const min = counts.length ? Math.min(...counts) : 0
    const imbalanced = perMember.length >= 2 && max - min >= 3
    return { perMember, unassigned, max, min, imbalanced }
  }, [tasks, members])

  const loading = projectsQuery.isLoading || tasksQuery.isLoading || membersQuery.isLoading

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs font-medium tracking-widest text-violet-400 uppercase">
            {activeTeam?.name || 'Workspace'} Analytics
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-nx-text sm:text-3xl">
            Nexus Pulse
          </h1>
          <p className="mt-1 text-sm text-nx-muted">
            Transparent, rule-based project health and workload metrics calculated live from your database.
          </p>
        </div>
      </div>

      {/* Transparent Rules Callout */}
      <div className="rounded-2xl border border-violet-500/25 bg-violet-500/6 p-4 text-xs leading-relaxed text-nx-muted">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
          <p>
            <strong className="text-nx-text">Project Health Rules (Transparent, No AI Guessing):</strong>{' '}
            <span className="text-emerald-400">Healthy</span> when on schedule with no overdue tasks ·{' '}
            <span className="text-amber-400">At Risk</span> when due within 7 days with under 75% completion or 1 overdue task ·{' '}
            <span className="text-rose-400">Delayed</span> when past due with incomplete tasks or 2+ overdue tasks ·{' '}
            <span className="text-violet-400">Completed</span> when marked completed or all tasks are done.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : projects.length === 0 && tasks.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-6 w-6" />}
          title="Not enough data for Nexus Pulse yet"
          description="Create projects and assign tasks to unlock health indicators, completion trends, and workload balance."
        />
      ) : (
        <>
          {/* Progress Rings Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="flex items-center gap-4">
              <ProgressRing value={metrics.avgProjectProgress} color="#8B5CF6" />
              <div>
                <p className="text-xs text-nx-muted">Project Completion</p>
                <p className="font-display text-lg font-bold text-nx-text">
                  {projects.length} projects
                </p>
                <p className="text-[11px] text-nx-muted">Average across workspace</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4">
              <ProgressRing value={metrics.completionRate} color="#34D399" />
              <div>
                <p className="text-xs text-nx-muted">Tasks Completed</p>
                <p className="font-display text-lg font-bold text-nx-text tabular-nums">
                  {metrics.completed} / {metrics.totalTasks}
                </p>
                <p className="text-[11px] text-nx-muted">{metrics.active} actively in flight</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4">
              <ProgressRing
                value={
                  metrics.totalTasks > 0
                    ? Math.round((metrics.overdue / metrics.totalTasks) * 100)
                    : 0
                }
                color="#F87171"
              />
              <div>
                <p className="text-xs text-nx-muted">Overdue Tasks</p>
                <p className="font-display text-lg font-bold text-rose-400 tabular-nums">
                  {metrics.overdue}
                </p>
                <p className="text-[11px] text-nx-muted">Past due and incomplete</p>
              </div>
            </Card>
            <Card className="flex items-center gap-4">
              <ProgressRing
                value={
                  projects.length > 0
                    ? Math.round((metrics.healthyCount / projects.length) * 100)
                    : 0
                }
                color="#38BDF8"
              />
              <div>
                <p className="text-xs text-nx-muted">Project Health</p>
                <p className="font-display text-lg font-bold text-nx-text tabular-nums">
                  {metrics.healthyCount} on track
                </p>
                <p className="text-[11px] text-nx-muted">
                  {metrics.atRiskCount} at risk · {metrics.delayedCount} delayed
                </p>
              </div>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <h2 className="font-display text-base font-semibold text-nx-text">
                Weekly Task Completion
              </h2>
              <p className="mb-4 text-xs text-nx-muted">Tasks moved to Done over the last 7 days</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyCompletions}>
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
                    <Line
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="#8B5CF6"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#A78BFA' }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="font-display text-base font-semibold text-nx-text">
                Workflow Distribution
              </h2>
              <p className="mb-4 text-xs text-nx-muted">Current task breakdown by status</p>
              {statusData.length === 0 ? (
                <p className="py-12 text-center text-xs text-nx-muted">No tasks yet.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={4}
                      >
                        {statusData.map((d) => (
                          <Cell key={d.name} fill={d.color} stroke="transparent" />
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
              )}
            </Card>
          </div>

          {/* Workload & Project Health */}
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-nx-text">
                    Workload Distribution
                  </h2>
                  <p className="text-xs text-nx-muted">Open tasks assigned per team member</p>
                </div>
                {workload.imbalanced && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">
                    <Scale className="h-3 w-3" /> Uneven load
                  </span>
                )}
              </div>

              {workload.perMember.length === 0 ? (
                <p className="py-6 text-center text-xs text-nx-muted">No members found.</p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={workload.perMember} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="var(--nx-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" stroke="var(--nx-text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} stroke="var(--nx-text-muted)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--nx-elevated)',
                          border: '1px solid var(--nx-border)',
                          borderRadius: '12px',
                          color: 'var(--nx-text)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="openTasks" name="Open" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="doneTasks" name="Completed" fill="#34D399" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {workload.unassigned > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {workload.unassigned} open {workload.unassigned === 1 ? 'task is' : 'tasks are'} currently unassigned.
                </p>
              )}
            </Card>

            <Card className="space-y-3">
              <div>
                <h2 className="font-display text-base font-semibold text-nx-text">
                  Project Health Breakdown
                </h2>
                <p className="text-xs text-nx-muted">Live status using transparent rules above</p>
              </div>
              <div className="space-y-2.5">
                {projects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/app/projects/${p.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-nx-border bg-nx-bg-secondary/60 px-3.5 py-2.5 transition-colors hover:border-violet-500/35"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-nx-text">{p.name}</p>
                      <p className="text-[11px] text-nx-muted">
                        {p.progress}% complete · {p.overdueTasks} overdue
                      </p>
                    </div>
                    <ProjectHealthBadge health={p.health} />
                  </Link>
                ))}
              </div>
            </Card>
          </div>

          {/* Recent Activity Timeline */}
          <Card>
            <h2 className="mb-4 font-display text-base font-semibold text-nx-text">
              Workspace Activity Timeline
            </h2>
            {activities.length === 0 ? (
              <p className="py-6 text-center text-xs text-nx-muted">No recent activity.</p>
            ) : (
              <ul className="space-y-3">
                {activities.slice(0, 8).map((a) => (
                  <li key={a.id} className="flex items-start gap-3">
                    <Avatar
                      src={a.actor?.avatar_url}
                      name={a.actor?.full_name}
                      id={a.actor_id || a.id}
                      size="sm"
                    />
                    <div>
                      <p className="text-xs text-nx-text/90">
                        <strong className="text-nx-text">{a.actor?.full_name || 'Member'}</strong>{' '}
                        {describeActivityAction(a.action, a.metadata)}
                      </p>
                      <p className="text-[11px] text-nx-muted">{formatRelativeDate(a.created_at)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </PageTransition>
  )
}
