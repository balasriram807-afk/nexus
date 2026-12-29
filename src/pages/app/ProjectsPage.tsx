// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import {
  Archive,
  Calendar,
  Edit3,
  FolderKanban,
  LayoutGrid,
  List,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import { ProjectHealthBadge, ProjectStatusBadge } from '@/components/ui/Display'
import { Select } from '@/components/ui/FormFields'
import { EmptyState, ErrorState, PageTransition, Skeleton } from '@/components/ui/Feedback'
import { ProjectFormModal } from '@/components/projects/ProjectFormModal'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { cn, formatShortDate } from '@/lib/utils'
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_META,
  type ProjectStatus,
  type ProjectWithStats,
} from '@/types/database'

export function ProjectsPage({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const { user } = useAuth()
  const { activeTeamId, isAdminOrOwner } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')
  const [sortBy, setSortBy] = useState<'updated' | 'due' | 'progress' | 'name'>('updated')
  const [formOpen, setFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<ProjectWithStats | null>(null)
  const [deletingProject, setDeletingProject] = useState<ProjectWithStats | null>(null)
  const [deleting, setDeleting] = useState(false)

  const urlWantsNew = searchParams.get('new') === '1' && Boolean(activeTeamId)
  const isFormOpen = formOpen || urlWantsNew

  const closeForm = () => {
    setFormOpen(false)
    setEditingProject(null)
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }

  const projectsQuery = useQuery({
    queryKey: ['projects', activeTeamId, user?.id],
    queryFn: () => projectService.listProjects(activeTeamId!, user?.id),
    enabled: Boolean(activeTeamId),
  })

  const filtered = useMemo(() => {
    let list = projectsQuery.data ?? []
    if (favoritesOnly) {
      list = list.filter((p) => p.isFavorite)
    }
    if (statusFilter !== 'all') {
      list = list.filter((p) => p.status === statusFilter)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'progress') return b.progress - a.progress
      if (sortBy === 'due') {
        if (!a.due_date && !b.due_date) return 0
        if (!a.due_date) return 1
        if (!b.due_date) return -1
        return a.due_date.localeCompare(b.due_date)
      }
      return b.updated_at.localeCompare(a.updated_at)
    })
  }, [projectsQuery.data, favoritesOnly, statusFilter, search, sortBy])

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['projects', activeTeamId] })
  }

  const handleToggleFavorite = async (project: ProjectWithStats) => {
    if (!user) return
    try {
      const next = await projectService.toggleFavorite(
        user.id,
        project.id,
        Boolean(project.isFavorite)
      )
      refresh()
      toast.success(next ? 'Added to favorites' : 'Removed from favorites', project.name)
    } catch (err) {
      toast.error('Could not update favorite', getFriendlyErrorMessage(err))
    }
  }

  const handleArchive = async (project: ProjectWithStats) => {
    if (!user) return
    try {
      await projectService.updateProject(project.id, project.team_id, user.id, {
        status: project.status === 'archived' ? 'active' : 'archived',
      })
      refresh()
      toast.success(
        project.status === 'archived' ? 'Project restored' : 'Project archived',
        project.name
      )
    } catch (err) {
      toast.error('Could not update project', getFriendlyErrorMessage(err))
    }
  }

  const handleDelete = async () => {
    if (!user || !deletingProject) return
    setDeleting(true)
    try {
      await projectService.deleteProject(
        deletingProject.id,
        deletingProject.team_id,
        user.id,
        deletingProject.name
      )
      setDeletingProject(null)
      refresh()
      toast.success('Project deleted')
    } catch (err) {
      toast.error('Could not delete project', getFriendlyErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">
            {favoritesOnly ? 'Favorite Projects' : 'Projects'}
          </h1>
          <p className="mt-1 text-sm text-nx-muted">
            {favoritesOnly
              ? 'Your pinned projects for quick daily access.'
              : 'Track initiatives, timelines, progress, and health across your workspace.'}
          </p>
        </div>
        {activeTeamId && isAdminOrOwner && (
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditingProject(null)
              setFormOpen(true)
            }}
          >
            New Project
          </Button>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="nx-card flex flex-col gap-3 rounded-2xl p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-nx-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="h-9 w-full rounded-xl border border-nx-border bg-nx-bg-secondary pl-9 pr-3 text-sm text-nx-text placeholder:text-nx-muted focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ProjectStatus)}
            className="h-9 w-36 text-xs"
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_META[s].label}
              </option>
            ))}
          </Select>

          <Select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-9 w-40 text-xs"
            aria-label="Sort projects"
          >
            <option value="updated">Recently updated</option>
            <option value="due">Due date</option>
            <option value="progress">Completion %</option>
            <option value="name">Name (A–Z)</option>
          </Select>

          <div className="flex rounded-xl border border-nx-border bg-nx-bg-secondary p-0.5">
            <button
              type="button"
              onClick={() => setView('grid')}
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                view === 'grid' ? 'bg-violet-500/20 text-violet-400' : 'text-nx-muted hover:text-nx-text'
              )}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={cn(
                'rounded-lg p-1.5 transition-colors',
                view === 'list' ? 'bg-violet-500/20 text-violet-400' : 'text-nx-muted hover:text-nx-text'
              )}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {projectsQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : projectsQuery.isError ? (
        <ErrorState
          description={getFriendlyErrorMessage(projectsQuery.error)}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={favoritesOnly ? <Star className="h-6 w-6" /> : <FolderKanban className="h-6 w-6" />}
          title={favoritesOnly ? 'No favorite projects yet' : 'No projects found'}
          description={
            favoritesOnly
              ? 'Click the star icon on any project to pin it here for fast access.'
              : search || statusFilter !== 'all'
                ? 'Try clearing your search or status filter.'
                : 'Create your first project to start organizing tasks and boards.'
          }
          action={
            !favoritesOnly && isAdminOrOwner && activeTeamId ? (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => {
                  setEditingProject(null)
                  setFormOpen(true)
                }}
              >
                Create Project
              </Button>
            ) : undefined
          }
        />
      ) : view === 'grid' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project, idx) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, delay: idx * 0.03 }}
              whileHover={{ y: -2 }}
              className="nx-card group flex flex-col rounded-2xl p-5 transition-colors hover:border-violet-500/40"
            >
              <div className="flex items-start justify-between gap-2">
                <Link to={`/app/projects/${project.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-base font-semibold text-nx-text group-hover:text-violet-300">
                    {project.name}
                  </h2>
                </Link>
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(project)}
                  className={cn(
                    'rounded-lg p-1.5 transition-colors',
                    project.isFavorite
                      ? 'text-amber-400 hover:bg-amber-500/10'
                      : 'text-nx-muted hover:bg-nx-elevated hover:text-amber-400'
                  )}
                  aria-label={project.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <Star className={cn('h-4 w-4', project.isFavorite && 'fill-current')} />
                </button>
              </div>

              <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-nx-muted">
                {project.description || 'No description added.'}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                <ProjectStatusBadge status={project.status} />
                <ProjectHealthBadge health={project.health} />
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-nx-muted">
                    {project.completedTasks}/{project.totalTasks} tasks done
                  </span>
                  <span className="font-semibold text-nx-text tabular-nums">{project.progress}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-nx-elevated">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-purple-400 transition-all duration-500"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-nx-border pt-3 text-xs text-nx-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {project.due_date ? formatShortDate(project.due_date) : 'No deadline'}
                </span>
                {isAdminOrOwner && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProject(project)
                        setFormOpen(true)
                      }}
                      className="rounded-lg p-1.5 hover:bg-nx-elevated hover:text-nx-text"
                      aria-label={`Edit ${project.name}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(project)}
                      className="rounded-lg p-1.5 hover:bg-nx-elevated hover:text-amber-400"
                      aria-label={project.status === 'archived' ? 'Restore project' : 'Archive project'}
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingProject(project)}
                      className="rounded-lg p-1.5 hover:bg-rose-500/10 hover:text-rose-400"
                      aria-label={`Delete ${project.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="nx-card overflow-x-auto rounded-2xl p-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-nx-border bg-nx-bg-secondary/70 text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
              <tr>
                <th className="px-5 py-3">Project</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3">Progress</th>
                <th className="px-4 py-3">Due date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nx-border">
              {filtered.map((project) => (
                <tr key={project.id} className="transition-colors hover:bg-nx-elevated/40">
                  <td className="px-5 py-3.5">
                    <Link
                      to={`/app/projects/${project.id}`}
                      className="font-semibold text-nx-text hover:text-violet-300"
                    >
                      {project.name}
                    </Link>
                    <p className="text-xs text-nx-muted">
                      {project.completedTasks}/{project.totalTasks} tasks done
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <ProjectStatusBadge status={project.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <ProjectHealthBadge health={project.health} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-nx-elevated">
                        <div
                          className="h-full rounded-full bg-violet-500"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium tabular-nums">{project.progress}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-nx-muted">
                    {formatShortDate(project.due_date)}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(project)}
                        className={cn(
                          'rounded-lg p-1.5',
                          project.isFavorite ? 'text-amber-400' : 'text-nx-muted hover:text-amber-400'
                        )}
                        aria-label="Toggle favorite"
                      >
                        <Star className={cn('h-3.5 w-3.5', project.isFavorite && 'fill-current')} />
                      </button>
                      {isAdminOrOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProject(project)
                              setFormOpen(true)
                            }}
                            className="rounded-lg p-1.5 text-nx-muted hover:text-nx-text"
                            aria-label="Edit project"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProject(project)}
                            className="rounded-lg p-1.5 text-nx-muted hover:text-rose-400"
                            aria-label="Delete project"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTeamId && (
        <ProjectFormModal
          open={isFormOpen}
          onClose={closeForm}
          teamId={activeTeamId}
          project={editingProject}
          onSaved={refresh}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete project?"
        description={`Deleting "${deletingProject?.name}" will permanently remove all associated tasks, comments, and activity logs.`}
        confirmLabel="Delete project"
      />
    </PageTransition>
  )
}
