// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns'
import { ChevronLeft, ChevronRight, FolderKanban, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Display'
import { PageTransition, Skeleton } from '@/components/ui/Feedback'
import { TaskFormModal } from '@/components/tasks/TaskFormModal'
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { taskService } from '@/services/taskService'
import { teamService } from '@/services/teamService'
import { cn, parseDateSafe } from '@/lib/utils'
import type { TaskWithRelations } from '@/types/database'

export function CalendarPage() {
  const { user } = useAuth()
  const { activeTeamId } = useWorkspace()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [mode, setMode] = useState<'month' | 'week'>('month')
  const [cursorDate, setCursorDate] = useState<Date>(new Date())
  const [createDate, setCreateDate] = useState<string>('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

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

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data])
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])

  const days = useMemo(() => {
    if (mode === 'week') {
      return eachDayOfInterval({
        start: startOfWeek(cursorDate),
        end: endOfWeek(cursorDate),
      })
    }
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(cursorDate)),
      end: endOfWeek(endOfMonth(cursorDate)),
    })
  }, [cursorDate, mode])

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  )

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['team-tasks'] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
  }

  const stepPrev = () =>
    setCursorDate((d) => (mode === 'month' ? subMonths(d, 1) : subWeeks(d, 1)))
  const stepNext = () =>
    setCursorDate((d) => (mode === 'month' ? addMonths(d, 1) : addWeeks(d, 1)))

  const openCreateOnDate = (day: Date) => {
    if (projects.length === 0) {
      toast.info('Create a project first', 'Tasks require a parent project.')
      return
    }
    setEditingTask(null)
    setCreateDate(format(day, 'yyyy-MM-dd'))
    setFormOpen(true)
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-nx-muted">
            Track project deadlines and task due dates across your schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-nx-border bg-nx-card p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('month')}
              className={cn(
                'rounded-lg px-3 py-1.5 transition-colors',
                mode === 'month' ? 'bg-violet-500/20 text-violet-400' : 'text-nx-muted hover:text-nx-text'
              )}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setMode('week')}
              className={cn(
                'rounded-lg px-3 py-1.5 transition-colors',
                mode === 'week' ? 'bg-violet-500/20 text-violet-400' : 'text-nx-muted hover:text-nx-text'
              )}
            >
              Week
            </button>
          </div>
          <Button
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => openCreateOnDate(new Date())}
          >
            Add Task
          </Button>
        </div>
      </div>

      {/* Calendar Controls */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-nx-border px-4 py-3.5 sm:px-5">
          <h2 className="font-display text-base font-semibold text-nx-text sm:text-lg">
            {mode === 'month'
              ? format(cursorDate, 'MMMM yyyy')
              : `Week of ${format(startOfWeek(cursorDate), 'MMM d, yyyy')}`}
          </h2>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="icon" onClick={stepPrev} aria-label="Previous period">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setCursorDate(new Date())}>
              Today
            </Button>
            <Button variant="ghost" size="icon" onClick={stepNext} aria-label="Next period">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {tasksQuery.isLoading ? (
          <div className="p-5">
            <Skeleton className="h-96" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 border-b border-nx-border bg-nx-bg-secondary/70 text-center text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-nx-border">
                {days.map((day) => {
                  const dayProjects = projects.filter((p) => {
                    const parsed = parseDateSafe(p.due_date)
                    return parsed && isSameDay(parsed, day)
                  })
                  const dayTasks = tasks.filter((t) => {
                    const parsed = parseDateSafe(t.due_date)
                    return parsed && isSameDay(parsed, day)
                  })
                  const inCurrentMonth = mode === 'week' || isSameMonth(day, cursorDate)
                  return (
                    <div
                      key={day.toISOString()}
                      className={cn(
                        'group flex flex-col gap-1 p-2 transition-colors hover:bg-nx-elevated/30',
                        mode === 'week' ? 'min-h-[260px]' : 'min-h-[112px]',
                        !inCurrentMonth && 'bg-nx-bg/50 opacity-50'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums',
                            isToday(day)
                              ? 'bg-violet-500 font-bold text-white'
                              : 'text-nx-muted'
                          )}
                        >
                          {format(day, 'd')}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCreateOnDate(day)}
                          className="rounded p-0.5 text-nx-muted opacity-0 transition-opacity hover:bg-nx-card hover:text-violet-400 group-hover:opacity-100"
                          aria-label={`Add task due ${format(day, 'MMM d')}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {dayProjects.map((p) => (
                        <button
                          key={`proj-${p.id}`}
                          type="button"
                          onClick={() => navigate(`/app/projects/${p.id}`)}
                          className="flex w-full items-center gap-1 truncate rounded-md border border-violet-500/35 bg-violet-500/15 px-1.5 py-0.5 text-left text-[10px] font-semibold text-violet-300 hover:bg-violet-500/25"
                        >
                          <FolderKanban className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{p.name}</span>
                        </button>
                      ))}

                      {dayTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTaskId(t.id)}
                          className={cn(
                            'w-full truncate rounded-md border px-1.5 py-0.5 text-left text-[10px] font-medium transition-colors',
                            t.status === 'done'
                              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400 line-through'
                              : t.priority === 'urgent'
                                ? 'border-rose-500/30 bg-rose-500/12 text-rose-300'
                                : 'border-nx-border bg-nx-card text-nx-text hover:border-violet-500/40'
                          )}
                        >
                          {t.title}
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </Card>

      {activeTeamId && (
        <TaskFormModal
          open={formOpen}
          onClose={() => {
            setFormOpen(false)
            setEditingTask(null)
          }}
          teamId={activeTeamId}
          projects={projects}
          members={members}
          defaultDueDate={createDate}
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
