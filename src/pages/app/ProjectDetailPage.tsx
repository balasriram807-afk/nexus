// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit3,
  FileText,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import {
  Avatar,
  Card,
  ProjectHealthBadge,
  ProjectStatusBadge,
  RoleBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@/components/ui/Display'
import {
  EmptyState,
  ErrorState,
  PageTransition,
  ProgressRing,
  Skeleton,
} from '@/components/ui/Feedback'
import { KanbanBoard } from '@/components/tasks/KanbanBoard'
import { TaskFormModal } from '@/components/tasks/TaskFormModal'
import { TaskDetailModal } from '@/components/tasks/TaskDetailModal'
import { ProjectFormModal } from '@/components/projects/ProjectFormModal'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { taskService } from '@/services/taskService'
import { teamService } from '@/services/teamService'
import { workspaceExtrasService } from '@/services/workspaceExtrasService'
import { getSupabaseClient, getFriendlyErrorMessage, isSupabaseConfigured } from '@/lib/supabase'
import {
  cn,
  describeActivityAction,
  formatDueDateLabel,
  formatFileSize,
  formatRelativeDate,
  formatShortDate,
} from '@/lib/utils'
import type { ProjectDocument, TaskStatus, TaskWithRelations } from '@/types/database'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'board', label: 'Board' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'members', label: 'Members' },
  { id: 'activity', label: 'Activity' },
  { id: 'files', label: 'Files' },
] as const

type TabId = (typeof TABS)[number]['id']

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { isAdminOrOwner } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()

  const initialTab = (searchParams.get('tab') as TabId) || 'board'
  const [activeTab, setActiveTab] = useState<TabId>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'board'
  )
  const [taskSearch, setTaskSearch] = useState('')
  const [taskFormOpen, setTaskFormOpen] = useState(false)
  const [defaultTaskStatus, setDefaultTaskStatus] = useState<TaskStatus>('todo')
  const [editingTask, setEditingTask] = useState<TaskWithRelations | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(searchParams.get('task'))
  const [editProjectOpen, setEditProjectOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [deletingDoc, setDeletingDoc] = useState<ProjectDocument | null>(null)

  const projectQuery = useQuery({
    queryKey: ['project', projectId, user?.id],
    queryFn: () => projectService.getProject(projectId!, user?.id),
    enabled: Boolean(projectId),
  })

  const project = projectQuery.data

  const tasksQuery = useQuery({
    queryKey: ['project-tasks', projectId],
    queryFn: () => taskService.listProjectTasks(projectId!),
    enabled: Boolean(projectId),
  })

  const membersQuery = useQuery({
    queryKey: ['team-members', project?.team_id],
    queryFn: () => teamService.listMembers(project!.team_id),
    enabled: Boolean(project?.team_id),
  })

  const activityQuery = useQuery({
    queryKey: ['project-activity', projectId],
    queryFn: () => projectService.listProjectActivity(projectId!),
    enabled: Boolean(projectId && (activeTab === 'activity' || activeTab === 'overview')),
  })

  const docsQuery = useQuery({
    queryKey: ['project-docs', project?.team_id, projectId],
    queryFn: () => workspaceExtrasService.listDocuments(project!.team_id, projectId!),
    enabled: Boolean(project?.team_id && projectId && activeTab === 'files'),
  })

  // Real-time task sync for this project
  useEffect(() => {
    if (!projectId || !isSupabaseConfigured) return
    const supabase = getSupabaseClient()
    const channel = supabase
      .channel(`nexus-project-${projectId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `project_id=eq.${projectId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] })
          void queryClient.invalidateQueries({ queryKey: ['project', projectId] })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [projectId, queryClient])

  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data])
  const filteredTasks = useMemo(() => {
    if (!taskSearch.trim()) return tasks
    const q = taskSearch.trim().toLowerCase()
    return tasks.filter(
      (t) => t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)
    )
  }, [tasks, taskSearch])

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId]
  )

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['project-tasks', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
    void queryClient.invalidateQueries({ queryKey: ['project-activity', projectId] })
    void queryClient.invalidateQueries({ queryKey: ['team-tasks'] })
  }

  const switchTab = (tab: TabId) => {
    setActiveTab(tab)
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab)
    setSearchParams(next, { replace: true })
  }

  const handleMoveTask = async (task: TaskWithRelations, newStatus: TaskStatus) => {
    if (!user || !project) return
    const previous = queryClient.getQueryData<TaskWithRelations[]>(['project-tasks', projectId])
    const targetCount = tasks.filter((t) => t.status === newStatus).length

    // Optimistic update
    queryClient.setQueryData<TaskWithRelations[]>(['project-tasks', projectId], (old) =>
      (old ?? []).map((t) =>
        t.id === task.id ? { ...t, status: newStatus, position: targetCount } : t
      )
    )

    try {
      await taskService.moveTaskStatus(
        task.id,
        project.team_id,
        project.id,
        user.id,
        task.title,
        newStatus,
        targetCount
      )
      refreshAll()
      toast.success('Task moved', `"${task.title}" moved to ${newStatus.replace('_', ' ')}`)
    } catch (err) {
      // Revert on failure
      if (previous) {
        queryClient.setQueryData(['project-tasks', projectId], previous)
      }
      toast.error('Move failed — reverted', getFriendlyErrorMessage(err))
    }
  }

  const handleToggleFavorite = async () => {
    if (!user || !project) return
    try {
      await projectService.toggleFavorite(user.id, project.id, Boolean(project.isFavorite))
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    } catch (err) {
      toast.error('Could not update favorite', getFriendlyErrorMessage(err))
    }
  }

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user || !project) return
    setUploading(true)
    setUploadProgress(10)
    try {
      await workspaceExtrasService.uploadDocument({
        teamId: project.team_id,
        projectId: project.id,
        userId: user.id,
        file,
        onProgress: setUploadProgress,
      })
      void queryClient.invalidateQueries({ queryKey: ['project-docs', project.team_id, projectId] })
      toast.success('File uploaded', file.name)
    } catch (err) {
      toast.error('Upload failed', getFriendlyErrorMessage(err))
    } finally {
      setUploading(false)
      setUploadProgress(0)
      e.target.value = ''
    }
  }

  const handleDeleteDoc = async () => {
    if (!deletingDoc || !user) return
    try {
      await workspaceExtrasService.deleteDocument(deletingDoc, user.id)
      setDeletingDoc(null)
      void queryClient.invalidateQueries({ queryKey: ['project-docs', project?.team_id, projectId] })
      toast.success('File deleted')
    } catch (err) {
      toast.error('Delete failed', getFriendlyErrorMessage(err))
    }
  }

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-1/2" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  if (projectQuery.isError || !project) {
    return (
      <ErrorState
        title="Project unavailable"
        description={
          projectQuery.isError
            ? getFriendlyErrorMessage(projectQuery.error)
            : 'This project does not exist or you do not have access to view it.'
        }
        onRetry={() => navigate('/app/projects')}
      />
    )
  }

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Link
            to="/app/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-nx-muted hover:text-nx-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to projects
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">
              {project.name}
            </h1>
            <button
              type="button"
              onClick={handleToggleFavorite}
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                project.isFavorite ? 'text-amber-400' : 'text-nx-muted hover:text-amber-400'
              )}
              aria-label="Toggle favorite"
            >
              <Star className={cn('h-4 w-4', project.isFavorite && 'fill-current')} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ProjectStatusBadge status={project.status} />
            <ProjectHealthBadge health={project.health} />
            {project.due_date && (
              <span className="inline-flex items-center gap-1 text-xs text-nx-muted">
                <Calendar className="h-3.5 w-3.5" /> Due {formatShortDate(project.due_date)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrOwner && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              onClick={() => setEditProjectOpen(true)}
            >
              Edit
            </Button>
          )}
          <Button
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingTask(null)
              setDefaultTaskStatus('todo')
              setTaskFormOpen(true)
            }}
          >
            Add Task
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-nx-border pb-px">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={cn(
              'relative shrink-0 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === tab.id ? 'text-violet-400' : 'text-nx-muted hover:text-nx-text'
            )}
          >
            {tab.label}
            {tab.id === 'tasks' && (
              <span className="ml-1.5 rounded-full bg-nx-elevated px-1.5 py-0.5 text-[10px] text-nx-muted">
                {tasks.length}
              </span>
            )}
            {activeTab === tab.id && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-violet-500" />
            )}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="space-y-4 lg:col-span-2">
            <h2 className="font-display text-base font-semibold text-nx-text">Project Summary</h2>
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-nx-muted">
              {project.description || 'No description added yet.'}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <div className="rounded-xl bg-nx-bg-secondary p-3.5">
                <p className="text-xs text-nx-muted">Total Tasks</p>
                <p className="mt-1 font-display text-xl font-bold text-nx-text tabular-nums">
                  {project.totalTasks}
                </p>
              </div>
              <div className="rounded-xl bg-nx-bg-secondary p-3.5">
                <p className="text-xs text-nx-muted">In Progress</p>
                <p className="mt-1 font-display text-xl font-bold text-violet-400 tabular-nums">
                  {project.inProgressTasks}
                </p>
              </div>
              <div className="rounded-xl bg-nx-bg-secondary p-3.5">
                <p className="text-xs text-nx-muted">Completed</p>
                <p className="mt-1 font-display text-xl font-bold text-emerald-400 tabular-nums">
                  {project.completedTasks}
                </p>
              </div>
              <div className="rounded-xl bg-nx-bg-secondary p-3.5">
                <p className="text-xs text-nx-muted">Overdue</p>
                <p className="mt-1 font-display text-xl font-bold text-rose-400 tabular-nums">
                  {project.overdueTasks}
                </p>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col items-center justify-center gap-3 text-center">
            <ProgressRing value={project.progress} size={112} strokeWidth={10} label="Complete" />
            <div>
              <p className="font-display text-sm font-semibold text-nx-text">Completion Rate</p>
              <p className="mt-0.5 text-xs text-nx-muted">
                Start: {formatShortDate(project.start_date)} · Due: {formatShortDate(project.due_date)}
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* Kanban Board Tab */}
      {activeTab === 'board' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-nx-muted" />
            <input
              type="text"
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              placeholder="Filter board tasks..."
              className="h-9 w-full rounded-xl border border-nx-border bg-nx-card pl-9 pr-3 text-sm text-nx-text placeholder:text-nx-muted focus:border-violet-500 focus:outline-none"
            />
          </div>
          {tasksQuery.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-80" />
              ))}
            </div>
          ) : (
            <KanbanBoard
              tasks={filteredTasks}
              onMoveTask={handleMoveTask}
              onSelectTask={(task) => setSelectedTaskId(task.id)}
              onCreateInColumn={(status) => {
                setEditingTask(null)
                setDefaultTaskStatus(status)
                setTaskFormOpen(true)
              }}
            />
          )}
        </div>
      )}

      {/* Tasks List Tab */}
      {activeTab === 'tasks' && (
        <Card className="overflow-x-auto p-0">
          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<Plus className="h-5 w-5" />}
              title="No tasks yet"
              description="Create your first task to start tracking work in this project."
              className="m-5"
            />
          ) : (
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-nx-border bg-nx-bg-secondary/70 text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nx-border">
                {filteredTasks.map((task) => {
                  const due = formatDueDateLabel(task.due_date)
                  return (
                    <tr
                      key={task.id}
                      onClick={() => setSelectedTaskId(task.id)}
                      className="cursor-pointer transition-colors hover:bg-nx-elevated/40"
                    >
                      <td className="px-5 py-3 font-medium text-nx-text">{task.title}</td>
                      <td className="px-4 py-3">
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td className="px-4 py-3">
                        <TaskPriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-4 py-3">
                        {task.assignee ? (
                          <span className="inline-flex items-center gap-2 text-xs text-nx-text">
                            <Avatar
                              src={task.assignee.avatar_url}
                              name={task.assignee.full_name}
                              id={task.assignee.id}
                              size="xs"
                            />
                            {task.assignee.full_name}
                          </span>
                        ) : (
                          <span className="text-xs text-nx-muted">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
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
          )}
        </Card>
      )}

      {/* Members Tab */}
      {activeTab === 'members' && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-nx-text">
              Workspace Members ({members.length})
            </h2>
            <Link to="/app/teams" className="text-xs font-medium text-violet-400 hover:underline">
              Manage team
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-nx-border bg-nx-bg-secondary/60 p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    src={m.profile?.avatar_url}
                    name={m.profile?.full_name}
                    email={m.profile?.email}
                    id={m.user_id}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-nx-text">
                      {m.profile?.full_name || 'Member'}
                    </p>
                    <p className="truncate text-xs text-nx-muted">{m.profile?.email}</p>
                  </div>
                </div>
                <RoleBadge role={m.role} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Activity Tab */}
      {activeTab === 'activity' && (
        <Card>
          <h2 className="mb-4 font-display text-base font-semibold text-nx-text">
            Project Activity
          </h2>
          {(activityQuery.data ?? []).length === 0 ? (
            <p className="py-8 text-center text-xs text-nx-muted">No project activity logged yet.</p>
          ) : (
            <ul className="space-y-3">
              {(activityQuery.data ?? []).map((act) => (
                <li key={act.id} className="flex items-start gap-3">
                  <Avatar
                    src={act.actor?.avatar_url}
                    name={act.actor?.full_name}
                    id={act.actor_id || act.id}
                    size="sm"
                  />
                  <div>
                    <p className="text-xs text-nx-text/90">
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
      )}

      {/* Files Tab */}
      {activeTab === 'files' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-nx-text">Project Files</h2>
              <p className="text-xs text-nx-muted">Stored privately inside Supabase Storage (max 25 MB)</p>
            </div>
            <label className="nx-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? `Uploading ${uploadProgress}%` : 'Upload File'}
              <input type="file" className="sr-only" disabled={uploading} onChange={handleFileUpload} />
            </label>
          </div>

          {uploading && (
            <div className="h-1.5 overflow-hidden rounded-full bg-nx-elevated">
              <div
                className="h-full bg-violet-500 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}

          {docsQuery.isError ? (
            <ErrorState
              description={getFriendlyErrorMessage(docsQuery.error)}
              onRetry={() => void docsQuery.refetch()}
            />
          ) : (docsQuery.data ?? []).length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No files uploaded yet"
              description="Upload specs, diagrams, or deliverables for this project."
            />
          ) : (
            <div className="space-y-2">
              {(docsQuery.data ?? []).map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-nx-border bg-nx-bg-secondary/60 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-5 w-5 shrink-0 text-violet-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-nx-text">{doc.name}</p>
                      <p className="text-[11px] text-nx-muted">
                        {formatFileSize(doc.size_bytes)} · {formatRelativeDate(doc.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Download ${doc.name}`}
                      onClick={() =>
                        workspaceExtrasService
                          .downloadDocument(doc)
                          .catch((err) => toast.error('Download failed', getFriendlyErrorMessage(err)))
                      }
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    {(isAdminOrOwner || doc.uploaded_by === user?.id) && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-rose-400 hover:bg-rose-500/10"
                        aria-label={`Delete ${doc.name}`}
                        onClick={() => setDeletingDoc(doc)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Modals */}
      <TaskFormModal
        open={taskFormOpen}
        onClose={() => {
          setTaskFormOpen(false)
          setEditingTask(null)
        }}
        teamId={project.team_id}
        projects={[{ id: project.id, name: project.name }]}
        members={members}
        defaultProjectId={project.id}
        defaultStatus={defaultTaskStatus}
        task={editingTask}
        onSaved={refreshAll}
      />

      <TaskDetailModal
        task={selectedTask}
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTaskId(null)}
        teamId={project.team_id}
        members={members}
        onUpdated={refreshAll}
        onDeleted={refreshAll}
        onEdit={(task) => {
          setSelectedTaskId(null)
          setEditingTask(task)
          setTaskFormOpen(true)
        }}
      />

      <ProjectFormModal
        open={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        teamId={project.team_id}
        project={project}
        onSaved={refreshAll}
      />

      <ConfirmDialog
        open={Boolean(deletingDoc)}
        onClose={() => setDeletingDoc(null)}
        onConfirm={handleDeleteDoc}
        title="Delete file?"
        description={`"${deletingDoc?.name}" will be permanently removed from Supabase Storage.`}
        confirmLabel="Delete file"
      />
    </PageTransition>
  )
}
