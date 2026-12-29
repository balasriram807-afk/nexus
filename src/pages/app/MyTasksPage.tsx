// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckSquare, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card, TaskPriorityBadge, TaskStatusBadge } from '@/components/ui/Display'
import { Select } from '@/components/ui/FormFields'
import { EmptyState, ErrorState, PageTransition, Skeleton } from '@/components/ui/Feedback'
import { TaskFormModal } from '@/components/tasks/TaskFormModal'
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { taskService } from '@/services/taskService'
import { teamService } from '@/services/teamService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { formatDueDateLabel, isTaskOverdue } from '@/lib/utils'
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  type TaskPriority,
  type TaskStatus,
  type TaskWithRelations,
} from '@/types/database'

export function MyTasksPage() {
  const { user } = useAuth()
  const { activeTeamId } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [dueFilter, setDueFilter] = useState<'all' | 'overdue' | 'upcoming' | 'nodate'>('all')
  const [sortBy, setSortBy] = useState<'due' | 'priority' | 'updated'>('due')

  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

  const tasksQuery = useQuery({
    queryKey: ['my-tasks', user?.id, activeTeamId],
    queryFn: () => taskService.listMyTasks(user!.id, activeTeamId),
    enabled: Boolean(user && activeTeamId),
  })

  const projectsQuery = useQuery({
    queryKey: ['projects', activeTeamId, user?.id],
    queryFn: () => projectService.listProjects(activeTeamId!, user?.id),
    enabled: Boolean(activeTeamId),
  })

  const membersQuery = useQuery({
    queryKey: ['team-members', activeTeamId],
    queryFn: () => teamService.listMembers(activeTeamId!),
    enabled: Boolean(activeTeamId),
  })

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])

  const urlWantsNew = searchParams.get('new') === '1' && projects.length > 0
  const isFormOpen = formOpen || urlWantsNew

  const closeForm = () => {
    setFormOpen(false)
    setEditingTask(null)
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }

  const filtered = useMemo(() => {
    let list = tasksQuery.data ?? []
    if (statusFilter !== 'all') list = list.filter((t) => t.status === statusFilter)
    if (priorityFilter !== 'all') list = list.filter((t) => t.priority === priorityFilter)
    if (dueFilter === 'overdue') list = list.filter((t) => isTaskOverdue(t))
    if (dueFilter === 'upcoming')
      list = list.filter((t) => t.due_date && !isTaskOverdue(t) && t.status !== 'done')
    if (dueFilter === 'nodate') list = list.filter((t) => !t.due_date)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.project?.name ?? '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        return TASK_PRIORITY_META[b.priority].rank - TASK_PRIORITY_META[a.priority].rank
      }
      if (sortBy === 'updated') return b.updated_at.localeCompare(a.updated_at)
      if (!a.due_date && !b.due_date) return 0
      if (!a.due_date) return 1
      if (!b.due_date) return -1
      return a.due_date.localeCompare(b.due_date)
    })
  }, [tasksQuery.data, statusFilter, priorityFilter, dueFilter, search, sortBy])

  const selectedTask = useMemo(
    () => (tasksQuery.data ?? []).find((t) => t.id === selectedTaskId) ?? null,
    [tasksQuery.data, selectedTaskId]
  )

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['my-tasks'] })
    void queryClient.invalidateQueries({ queryKey: ['team-tasks'] })
    void queryClient.invalidateQueries({ queryKey: ['project-tasks'] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">My Tasks</h1>
          <p className="mt-1 text-sm text-nx-muted">
            Everything assigned to you in the current workspace.
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => {
            if (projects.length === 0) {
              toast.info('Create a project first', 'Tasks belong to a project.')
              return
            }
            setEditingTask(null)
            setFormOpen(true)
          }}
        >
          New Task
        </Button>
      </div>

      {/* Filters */}
      <div className="nx-card flex flex-col gap-3 rounded-2xl p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-nx-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned tasks..."
            className="h-9 w-full rounded-xl border border-nx-border bg-nx-bg-secondary pl-9 pr-3 text-sm text-nx-text placeholder:text-nx-muted focus:border-violet-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-9 w-36 text-xs"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_META[s].label}
              </option>
            ))}
          </Select>

          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
            className="h-9 w-36 text-xs"
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_META[p].label}
              </option>
            ))}
          </Select>

          <Select
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value as typeof dueFilter)}
            className="h-9 w-36 text-xs"
            aria-label="Filter by due date"
          >
            <option value="all">All deadlines</option>
            <option value="overdue">Overdue</option>
            <option value="upcoming">Upcoming</option>
            <option value="nodate">No deadline</option>
          </Select>

          <Select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-9 w-36 text-xs"
            aria-label="Sort tasks"
          >
            <option value="due">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="updated">Sort: Updated</option>
          </Select>
        </div>
      </div>

      {tasksQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : tasksQuery.isError ? (
        <ErrorState
          description={getFriendlyErrorMessage(tasksQuery.error)}
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-6 w-6" />}
          title="No assigned tasks found"
          description="Tasks assigned to your account in this workspace appear here."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-nx-border bg-nx-bg-secondary/70 text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
              <tr>
                <th className="px-5 py-3">Task</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Due date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nx-border">
              {filtered.map((task) => {
                const due = formatDueDateLabel(task.due_date)
                return (
                  <tr
                    key={task.id}
                    onClick={() => setSelectedTaskId(task.id)}
                    className="cursor-pointer transition-colors hover:bg-nx-elevated/40"
                  >
                    <td className="px-5 py-3.5 font-medium text-nx-text">{task.title}</td>
                    <td className="px-4 py-3.5 text-xs text-nx-muted">
                      {task.project?.name || 'Project'}
                    </td>
                    <td className="px-4 py-3.5">
                      <TaskStatusBadge status={task.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <TaskPriorityBadge priority={task.priority} />
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span
                        className={
                          task.status === 'done'
                            ? 'text-nx-muted'
                            : due.isOverdue
                              ? 'font-semibold text-rose-400'
                              : due.isDueSoon
                                ? 'font-semibold text-amber-400'
                                : 'text-nx-muted'
                        }
                      >
                        {due.label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      {activeTeamId && (
        <TaskFormModal
          open={isFormOpen}
          onClose={closeForm}
          teamId={activeTeamId}
          projects={projects}
          members={members}
          task={editingTask}
          onSaved={refresh}
        />
      )}

      {activeTeamId && (
        <TaskDetailModal
          task={selectedTask}
          open={Boolean(selectedTask)}
          onClose={() => setSelectedTaskId(null)}
          teamId={activeTeamId}
          members={members}
          onUpdated={refresh}
          onDeleted={refresh}
          onEdit={(task) => {
            setSelectedTaskId(null)
            setEditingTask(task)
            setFormOpen(true)
          }}
        />
      )}
    </PageTransition>
  )
}
