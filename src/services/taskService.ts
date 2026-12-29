// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { getSupabaseClient } from '@/lib/supabase'
import type {
  Profile,
  Project,
  Task,
  TaskComment,
  TaskPriority,
  TaskStatus,
  TaskWithRelations,
} from '@/types/database'

type MiniProfile = Pick<Profile, 'id' | 'full_name' | 'avatar_url' | 'email'>
type MiniProject = Pick<Project, 'id' | 'name' | 'team_id' | 'status' | 'due_date'>

/**
 * Hydrates assignee/creator profiles and parent projects without depending on
 * PostgreSQL foreign-key constraint names (e.g. tasks_assignee_id_fkey), so
 * queries work reliably across pre-existing Supabase schemas.
 */
async function hydrateTasks(rawTasks: Task[]): Promise<TaskWithRelations[]> {
  if (rawTasks.length === 0) return []
  const supabase = getSupabaseClient()

  const profileIds = Array.from(
    new Set(
      rawTasks
        .flatMap((t) => [t.assignee_id, t.created_by])
        .filter((id): id is string => Boolean(id))
    )
  )
  const projectIds = Array.from(new Set(rawTasks.map((t) => t.project_id).filter(Boolean)))

  const [profilesRes, projectsRes] = await Promise.all([
    profileIds.length > 0
      ? supabase.from('profiles').select('id, full_name, avatar_url, email').in('id', profileIds)
      : Promise.resolve({ data: [] as MiniProfile[] }),
    projectIds.length > 0
      ? supabase.from('projects').select('id, name, team_id, status, due_date').in('id', projectIds)
      : Promise.resolve({ data: [] as MiniProject[] }),
  ])

  const profileMap = new Map<string, MiniProfile>()
  for (const p of (profilesRes.data ?? []) as MiniProfile[]) {
    profileMap.set(p.id, p)
  }

  const projectMap = new Map<string, MiniProject>()
  for (const proj of (projectsRes.data ?? []) as MiniProject[]) {
    projectMap.set(proj.id, proj)
  }

  return rawTasks.map((task) => ({
    ...task,
    project: projectMap.get(task.project_id) ?? null,
    assignee: task.assignee_id ? profileMap.get(task.assignee_id) ?? null : null,
    creator: task.created_by ? profileMap.get(task.created_by) ?? null : null,
  }))
}

async function hydrateComments(rawComments: TaskComment[]): Promise<TaskComment[]> {
  if (rawComments.length === 0) return []
  const supabase = getSupabaseClient()
  const authorIds = Array.from(new Set(rawComments.map((c) => c.author_id).filter(Boolean)))
  if (authorIds.length === 0) return rawComments

  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url, email')
    .in('id', authorIds)

  const map = new Map<string, MiniProfile>()
  for (const p of (data ?? []) as MiniProfile[]) {
    map.set(p.id, p)
  }

  return rawComments.map((c) => ({
    ...c,
    author: map.get(c.author_id) ?? null,
  }))
}

export const taskService = {
  async listProjectTasks(projectId: string): Promise<TaskWithRelations[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: false })
    if (error) throw error
    return hydrateTasks((data ?? []) as Task[])
  },

  async listTeamTasks(teamId: string): Promise<TaskWithRelations[]> {
    const supabase = getSupabaseClient()
    const { data: projects, error: projError } = await supabase
      .from('projects')
      .select('id')
      .eq('team_id', teamId)
    if (projError) throw projError

    const projectIds = (projects ?? []).map((p) => (p as { id: string }).id)
    if (projectIds.length === 0) return []

    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .in('project_id', projectIds)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
    if (error) throw error
    return hydrateTasks((data ?? []) as Task[])
  },

  async listMyTasks(userId: string, teamId?: string | null): Promise<TaskWithRelations[]> {
    const supabase = getSupabaseClient()
    let query = supabase
      .from('tasks')
      .select('*')
      .eq('assignee_id', userId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('updated_at', { ascending: false })

    if (teamId) {
      const { data: projects, error: projError } = await supabase
        .from('projects')
        .select('id')
        .eq('team_id', teamId)
      if (projError) throw projError
      const ids = (projects ?? []).map((p) => (p as { id: string }).id)
      if (ids.length === 0) return []
      query = query.in('project_id', ids)
    }

    const { data, error } = await query
    if (error) throw error
    return hydrateTasks((data ?? []) as Task[])
  },

  async getTask(taskId: string): Promise<TaskWithRelations | null> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .maybeSingle()
    if (error) throw error
    if (!data) return null
    const [hydrated] = await hydrateTasks([data as Task])
    return hydrated ?? null
  },

  async createTask(
    actorId: string,
    teamId: string,
    input: {
      projectId: string
      title: string
      description?: string | null
      status: TaskStatus
      priority: TaskPriority
      assigneeId?: string | null
      dueDate?: string | null
      position?: number
    }
  ): Promise<TaskWithRelations> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('tasks')
      .insert({
        project_id: input.projectId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        status: input.status,
        priority: input.priority,
        assignee_id: input.assigneeId || null,
        created_by: actorId,
        due_date: input.dueDate || null,
        position: input.position ?? 0,
      })
      .select('*')
      .single()
    if (error) throw error

    const [task] = await hydrateTasks([data as Task])
    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: task.project_id,
      task_id: task.id,
      actor_id: actorId,
      action: 'task.created',
      entity_type: 'task',
      entity_id: task.id,
      metadata: { title: task.title, status: task.status, priority: task.priority },
    })

    return task
  },

  async updateTask(
    taskId: string,
    teamId: string,
    projectId: string,
    actorId: string,
    updates: Partial<{
      title: string
      description: string | null
      status: TaskStatus
      priority: TaskPriority
      assignee_id: string | null
      due_date: string | null
      position: number
    }>,
    context?: { action?: string; title?: string }
  ): Promise<TaskWithRelations> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', taskId)
      .select('*')
      .single()
    if (error) throw error

    const [task] = await hydrateTasks([data as Task])
    const action =
      context?.action ??
      (updates.status !== undefined
        ? 'task.status_changed'
        : updates.assignee_id !== undefined
          ? 'task.assigned'
          : 'task.updated')

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: projectId,
      task_id: taskId,
      actor_id: actorId,
      action,
      entity_type: 'task',
      entity_id: taskId,
      metadata: {
        title: context?.title ?? task.title,
        status: task.status,
        priority: task.priority,
      },
    })

    return task
  },

  async moveTaskStatus(
    taskId: string,
    teamId: string,
    projectId: string,
    actorId: string,
    title: string,
    newStatus: TaskStatus,
    newPosition: number
  ): Promise<Task> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: newStatus, position: newPosition })
      .eq('id', taskId)
      .select('*')
      .single()
    if (error) throw error

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: projectId,
      task_id: taskId,
      actor_id: actorId,
      action: 'task.status_changed',
      entity_type: 'task',
      entity_id: taskId,
      metadata: { title, status: newStatus },
    })

    return data as Task
  },

  async deleteTask(taskId: string, teamId: string, projectId: string, actorId: string, title: string) {
    const supabase = getSupabaseClient()
    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: projectId,
      task_id: null,
      actor_id: actorId,
      action: 'task.deleted',
      entity_type: 'task',
      entity_id: taskId,
      metadata: { title },
    })
    const { error } = await supabase.from('tasks').delete().eq('id', taskId)
    if (error) throw error
  },

  async listComments(taskId: string): Promise<TaskComment[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('task_comments')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: true })
    if (error) throw error
    return hydrateComments((data ?? []) as TaskComment[])
  },

  async addComment(input: {
    taskId: string
    taskTitle: string
    projectId: string
    teamId: string
    authorId: string
    content: string
  }): Promise<TaskComment> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('task_comments')
      .insert({
        task_id: input.taskId,
        author_id: input.authorId,
        content: input.content.trim(),
      })
      .select('*')
      .single()
    if (error) throw error

    const [comment] = await hydrateComments([data as TaskComment])
    await supabase.from('activity_logs').insert({
      team_id: input.teamId,
      project_id: input.projectId,
      task_id: input.taskId,
      actor_id: input.authorId,
      action: 'comment.created',
      entity_type: 'comment',
      entity_id: comment.id,
      metadata: { title: input.taskTitle },
    })

    return comment
  },

  async updateComment(commentId: string, content: string): Promise<TaskComment> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('task_comments')
      .update({ content: content.trim() })
      .eq('id', commentId)
      .select('*')
      .single()
    if (error) throw error
    const [comment] = await hydrateComments([data as TaskComment])
    return comment
  },

  async deleteComment(commentId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase.from('task_comments').delete().eq('id', commentId)
    if (error) throw error
  },
}
