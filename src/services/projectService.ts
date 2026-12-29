// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { getSupabaseClient } from '@/lib/supabase'
import { computeProjectHealth, isTaskOverdue } from '@/lib/utils'
import type {
  ActivityLog,
  Project,
  ProjectStatus,
  ProjectWithStats,
  Task,
} from '@/types/database'

export const projectService = {
  async listProjects(teamId: string, userId?: string): Promise<ProjectWithStats[]> {
    const supabase = getSupabaseClient()
    const { data: projects, error } = await supabase
      .from('projects')
      .select('*')
      .eq('team_id', teamId)
      .order('updated_at', { ascending: false })
    if (error) throw error

    const projectRows = (projects ?? []) as Project[]
    if (projectRows.length === 0) return []

    const projectIds = projectRows.map((p) => p.id)

    const [tasksRes, favoritesRes] = await Promise.all([
      supabase
        .from('tasks')
        .select('id, project_id, status, due_date')
        .in('project_id', projectIds),
      userId
        ? supabase
            .from('project_favorites')
            .select('project_id')
            .eq('user_id', userId)
            .in('project_id', projectIds)
        : Promise.resolve({ data: [] as Array<{ project_id: string }>, error: null }),
    ])

    const tasksByProject = new Map<string, Array<Pick<Task, 'id' | 'project_id' | 'status' | 'due_date'>>>()
    for (const t of (tasksRes.data ?? []) as Array<Pick<Task, 'id' | 'project_id' | 'status' | 'due_date'>>) {
      const list = tasksByProject.get(t.project_id) ?? []
      list.push(t)
      tasksByProject.set(t.project_id, list)
    }

    const favData = favoritesRes.error?.code === '42P01' ? [] : favoritesRes.data ?? []
    const favSet = new Set((favData as Array<{ project_id: string }>).map((f) => f.project_id))

    return projectRows.map((project) => {
      const projectTasks = tasksByProject.get(project.id) ?? []
      const totalTasks = projectTasks.length
      const completedTasks = projectTasks.filter((t) => t.status === 'done').length
      const inProgressTasks = projectTasks.filter(
        (t) => t.status === 'in_progress' || t.status === 'review'
      ).length
      const overdueTasks = projectTasks.filter((t) => isTaskOverdue(t)).length
      const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

      return {
        ...project,
        totalTasks,
        completedTasks,
        inProgressTasks,
        overdueTasks,
        progress,
        isFavorite: favSet.has(project.id),
        health: computeProjectHealth(project, projectTasks),
      }
    })
  },

  async getProject(projectId: string, userId?: string): Promise<ProjectWithStats | null> {
    const supabase = getSupabaseClient()
    const { data: project, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .maybeSingle()
    if (error) throw error
    if (!project) return null

    const [tasksRes, favRes] = await Promise.all([
      supabase.from('tasks').select('id, project_id, status, due_date').eq('project_id', projectId),
      userId
        ? supabase
            .from('project_favorites')
            .select('id')
            .eq('user_id', userId)
            .eq('project_id', projectId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ])

    const projectTasks = (tasksRes.data ?? []) as Array<Pick<Task, 'id' | 'project_id' | 'status' | 'due_date'>>
    const totalTasks = projectTasks.length
    const completedTasks = projectTasks.filter((t) => t.status === 'done').length
    const inProgressTasks = projectTasks.filter(
      (t) => t.status === 'in_progress' || t.status === 'review'
    ).length
    const overdueTasks = projectTasks.filter((t) => isTaskOverdue(t)).length
    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

    return {
      ...(project as Project),
      totalTasks,
      completedTasks,
      inProgressTasks,
      overdueTasks,
      progress,
      isFavorite: favRes.error ? false : Boolean(favRes.data),
      health: computeProjectHealth(project as Project, projectTasks),
    }
  },

  async createProject(
    actorId: string,
    input: {
      teamId: string
      name: string
      description?: string | null
      status: ProjectStatus
      startDate?: string | null
      dueDate?: string | null
    }
  ): Promise<Project> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('projects')
      .insert({
        team_id: input.teamId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        status: input.status,
        start_date: input.startDate || null,
        due_date: input.dueDate || null,
        created_by: actorId,
      })
      .select('*')
      .single()
    if (error) throw error

    const project = data as Project
    await supabase.from('activity_logs').insert({
      team_id: project.team_id,
      project_id: project.id,
      actor_id: actorId,
      action: 'project.created',
      entity_type: 'project',
      entity_id: project.id,
      metadata: { name: project.name, status: project.status },
    })
    return project
  },

  async updateProject(
    projectId: string,
    teamId: string,
    actorId: string,
    updates: Partial<{
      name: string
      description: string | null
      status: ProjectStatus
      start_date: string | null
      due_date: string | null
    }>
  ): Promise<Project> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', projectId)
      .select('*')
      .single()
    if (error) throw error

    const project = data as Project
    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: projectId,
      actor_id: actorId,
      action: updates.status === 'archived' ? 'project.archived' : 'project.updated',
      entity_type: 'project',
      entity_id: projectId,
      metadata: { name: project.name, status: project.status },
    })
    return project
  },

  async deleteProject(projectId: string, teamId: string, actorId: string, name: string) {
    const supabase = getSupabaseClient()
    await supabase.from('activity_logs').insert({
      team_id: teamId,
      project_id: null,
      actor_id: actorId,
      action: 'project.deleted',
      entity_type: 'project',
      entity_id: projectId,
      metadata: { name },
    })
    const { error } = await supabase.from('projects').delete().eq('id', projectId)
    if (error) throw error
  },

  async toggleFavorite(userId: string, projectId: string, currentlyFavorite: boolean) {
    const supabase = getSupabaseClient()
    if (currentlyFavorite) {
      const { error } = await supabase
        .from('project_favorites')
        .delete()
        .eq('user_id', userId)
        .eq('project_id', projectId)
      if (error) throw error
      return false
    } else {
      const { error } = await supabase
        .from('project_favorites')
        .insert({ user_id: userId, project_id: projectId })
      if (error) throw error
      return true
    }
  },

  async listProjectActivity(projectId: string, limit = 30): Promise<ActivityLog[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, actor:profiles(id, full_name, avatar_url)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data ?? []) as unknown as ActivityLog[]
  },
}
