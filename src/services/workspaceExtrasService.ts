// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { getSupabaseClient } from '@/lib/supabase'
import { ALLOWED_UPLOAD_EXTENSIONS, MAX_UPLOAD_BYTES } from '@/lib/utils'
import type { AppNotification, ProjectDocument } from '@/types/database'

export interface GlobalSearchResults {
  projects: Array<{ id: string; name: string; status: string; team_id: string }>
  tasks: Array<{ id: string; title: string; status: string; priority: string; project_id: string }>
  teams: Array<{ id: string; name: string; description: string | null }>
}

export const workspaceExtrasService = {
  // ---------------------------------------------------------------------------
  // Documents & Storage
  // ---------------------------------------------------------------------------
  async listDocuments(teamId: string, projectId?: string): Promise<ProjectDocument[]> {
    const supabase = getSupabaseClient()
    let query = supabase
      .from('project_documents')
      .select(
        '*, project:projects(id, name), uploader:profiles(id, full_name, avatar_url)'
      )
      .eq('team_id', teamId)
      .order('created_at', { ascending: false })

    if (projectId) {
      query = query.eq('project_id', projectId)
    }

    const { data, error } = await query
    if (error) throw error
    return (data ?? []) as unknown as ProjectDocument[]
  },

  async uploadDocument(input: {
    teamId: string
    projectId: string
    userId: string
    file: File
    onProgress?: (percent: number) => void
  }): Promise<ProjectDocument> {
    const ext = input.file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
      throw new Error(
        `Unsupported file type ".${ext || 'unknown'}". Allowed: ${ALLOWED_UPLOAD_EXTENSIONS.slice(0, 12).join(', ')}...`
      )
    }
    if (input.file.size > MAX_UPLOAD_BYTES) {
      throw new Error('File exceeds the 25 MB upload limit.')
    }

    const supabase = getSupabaseClient()
    const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const storagePath = `${input.teamId}/${input.projectId}/${Date.now()}-${safeName}`

    input.onProgress?.(20)

    const { error: uploadError } = await supabase.storage
      .from('project-files')
      .upload(storagePath, input.file, {
        cacheControl: '3600',
        contentType: input.file.type || 'application/octet-stream',
        upsert: false,
      })
    if (uploadError) throw uploadError

    input.onProgress?.(75)

    const { data, error: metaError } = await supabase
      .from('project_documents')
      .insert({
        team_id: input.teamId,
        project_id: input.projectId,
        uploaded_by: input.userId,
        name: input.file.name,
        storage_path: storagePath,
        mime_type: input.file.type || 'application/octet-stream',
        size_bytes: input.file.size,
      })
      .select('*, project:projects(id, name), uploader:profiles(id, full_name, avatar_url)')
      .single()

    if (metaError) {
      // Roll back storage object if DB insert fails
      await supabase.storage.from('project-files').remove([storagePath])
      throw metaError
    }

    await supabase.from('activity_logs').insert({
      team_id: input.teamId,
      project_id: input.projectId,
      actor_id: input.userId,
      action: 'document.uploaded',
      entity_type: 'document',
      entity_id: (data as { id: string }).id,
      metadata: { name: input.file.name, size_bytes: input.file.size },
    })

    input.onProgress?.(100)
    return data as unknown as ProjectDocument
  },

  async downloadDocument(doc: ProjectDocument): Promise<void> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.storage
      .from('project-files')
      .createSignedUrl(doc.storage_path, 60, { download: doc.name })
    if (error) throw error
    if (!data?.signedUrl) throw new Error('Unable to generate download URL.')

    const link = document.createElement('a')
    link.href = data.signedUrl
    link.download = doc.name
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  },

  async deleteDocument(doc: ProjectDocument, actorId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error: storageError } = await supabase.storage
      .from('project-files')
      .remove([doc.storage_path])
    if (storageError) throw storageError

    const { error: dbError } = await supabase
      .from('project_documents')
      .delete()
      .eq('id', doc.id)
    if (dbError) throw dbError

    await supabase.from('activity_logs').insert({
      team_id: doc.team_id,
      project_id: doc.project_id,
      actor_id: actorId,
      action: 'document.deleted',
      entity_type: 'document',
      entity_id: doc.id,
      metadata: { name: doc.name },
    })
  },

  // ---------------------------------------------------------------------------
  // Notifications
  // ---------------------------------------------------------------------------
  async listNotifications(userId: string, limit = 40): Promise<AppNotification[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('notifications')
      .select('*, actor:profiles(id, full_name, avatar_url)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) {
      if (error.code === '42P01') return []
      throw error
    }
    return (data ?? []) as unknown as AppNotification[]
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
    if (error) throw error
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false)
    if (error) throw error
  },

  // ---------------------------------------------------------------------------
  // Global Search (RLS-scoped to user's accessible records)
  // ---------------------------------------------------------------------------
  async globalSearch(queryText: string, teamId?: string | null): Promise<GlobalSearchResults> {
    const q = queryText.trim()
    if (q.length < 2) return { projects: [], tasks: [], teams: [] }

    const supabase = getSupabaseClient()
    const pattern = `%${q.replace(/[%_,]/g, '')}%`

    const projectsQuery = supabase
      .from('projects')
      .select('id, name, status, team_id')
      .ilike('name', pattern)
      .limit(8)
    if (teamId) projectsQuery.eq('team_id', teamId)

    const teamsQuery = supabase
      .from('teams')
      .select('id, name, description')
      .ilike('name', pattern)
      .limit(6)

    const tasksQuery = supabase
      .from('tasks')
      .select('id, title, status, priority, project_id')
      .ilike('title', pattern)
      .limit(10)

    const [projRes, taskRes, teamRes] = await Promise.all([
      projectsQuery,
      tasksQuery,
      teamsQuery,
    ])

    return {
      projects: (projRes.data ?? []) as GlobalSearchResults['projects'],
      tasks: (taskRes.data ?? []) as GlobalSearchResults['tasks'],
      teams: (teamRes.data ?? []) as GlobalSearchResults['teams'],
    }
  },
}
