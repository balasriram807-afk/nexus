// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { appConfig, getSupabaseClient } from '@/lib/supabase'
import type {
  ActivityLog,
  CreatedInvitationResult,
  InvitationPreview,
  Team,
  TeamInvitation,
  TeamMember,
  TeamRole,
  TeamWithRole,
} from '@/types/database'

export const teamService = {
  async listUserTeams(userId: string): Promise<TeamWithRole[]> {
    const supabase = getSupabaseClient()
    const { data: memberships, error } = await supabase
      .from('team_members')
      .select('role, team:teams(*)')
      .eq('user_id', userId)
      .order('joined_at', { ascending: true })

    if (error) throw error

    const rows = (memberships ?? []) as unknown as Array<{ role: TeamRole; team: Team | null }>
    const teams: TeamWithRole[] = rows
      .filter((r): r is { role: TeamRole; team: Team } => Boolean(r.team))
      .map((r) => ({ ...r.team, role: r.role }))

    if (teams.length === 0) return []

    const teamIds = teams.map((t) => t.id)
    const { data: counts } = await supabase
      .from('team_members')
      .select('team_id')
      .in('team_id', teamIds)

    const countMap = new Map<string, number>()
    for (const c of counts ?? []) {
      const id = (c as { team_id: string }).team_id
      countMap.set(id, (countMap.get(id) ?? 0) + 1)
    }

    return teams.map((t) => ({ ...t, memberCount: countMap.get(t.id) ?? 1 }))
  },

  async createTeam(input: { name: string; description?: string | null }): Promise<Team> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('create_team_with_owner', {
      team_name: input.name.trim(),
      team_description: input.description?.trim() || null,
    })
    if (error) throw error
    return data as Team
  },

  async updateTeam(
    teamId: string,
    actorId: string,
    updates: { name: string; description?: string | null }
  ): Promise<Team> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('teams')
      .update({
        name: updates.name.trim(),
        description: updates.description?.trim() || null,
      })
      .eq('id', teamId)
      .select('*')
      .single()
    if (error) throw error

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      actor_id: actorId,
      action: 'team.updated',
      entity_type: 'team',
      entity_id: teamId,
      metadata: { name: updates.name.trim() },
    })

    return data as Team
  },

  async deleteTeam(teamId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase.from('teams').delete().eq('id', teamId)
    if (error) throw error
  },

  async listMembers(teamId: string): Promise<TeamMember[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('team_members')
      .select('id, team_id, user_id, role, joined_at, profile:profiles(*)')
      .eq('team_id', teamId)
      .order('joined_at', { ascending: true })
    if (error) throw error
    return (data ?? []) as unknown as TeamMember[]
  },

  async updateMemberRole(
    teamId: string,
    memberId: string,
    actorId: string,
    role: Exclude<TeamRole, 'owner'>
  ): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('team_members')
      .update({ role })
      .eq('id', memberId)
      .eq('team_id', teamId)
    if (error) throw error

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      actor_id: actorId,
      action: 'member.role_updated',
      entity_type: 'team_member',
      entity_id: memberId,
      metadata: { role },
    })
  },

  async removeMember(teamId: string, memberId: string, actorId: string): Promise<void> {
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('team_members')
      .delete()
      .eq('id', memberId)
      .eq('team_id', teamId)
    if (error) throw error

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      actor_id: actorId,
      action: 'member.removed',
      entity_type: 'team_member',
      entity_id: memberId,
      metadata: {},
    })
  },

  async listInvitations(teamId: string): Promise<TeamInvitation[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('team_invitations_safe')
      .select('id, team_id, email, role, status, invited_by, expires_at, accepted_at, created_at')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as TeamInvitation[]
  },

  async createInvitation(input: {
    teamId: string
    teamName: string
    email: string
    role: Exclude<TeamRole, 'owner'>
  }): Promise<{
    invitation: CreatedInvitationResult
    inviteUrl: string
    emailSent: boolean
    emailNotice?: string
  }> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('create_team_invitation', {
      target_team_id: input.teamId,
      invite_email: input.email.trim().toLowerCase(),
      invite_role: input.role,
      expires_in_days: 7,
    })
    if (error) throw error

    const invitation = data as CreatedInvitationResult
    const inviteUrl = `${appConfig.appUrl}/invite/${invitation.invite_token}`

    // Attempt optional Edge Function email delivery; never fake success
    let emailSent = false
    let emailNotice: string | undefined =
      'Email provider is not configured. Copy and share the invite link directly.'

    try {
      const { data: fnData, error: fnError } = await supabase.functions.invoke('send-invitation', {
        body: {
          email: invitation.email,
          teamName: input.teamName,
          role: input.role,
          inviteUrl,
        },
      })
      if (!fnError && fnData?.sent === true) {
        emailSent = true
        emailNotice = undefined
      } else if (typeof fnData?.message === 'string') {
        emailNotice = fnData.message
      }
    } catch {
      // Edge function not deployed yet; keep honest notice
    }

    return { invitation, inviteUrl, emailSent, emailNotice }
  },

  async cancelInvitation(teamId: string, invitationId: string, actorId: string, email: string) {
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('team_invitations')
      .update({ status: 'cancelled' })
      .eq('id', invitationId)
      .eq('team_id', teamId)
    if (error) throw error

    await supabase.from('activity_logs').insert({
      team_id: teamId,
      actor_id: actorId,
      action: 'invitation.cancelled',
      entity_type: 'invitation',
      entity_id: invitationId,
      metadata: { email },
    })
  },

  async getInvitationPreview(token: string): Promise<InvitationPreview | null> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('get_invitation_preview', { raw_token: token })
    if (error) throw error
    return data as InvitationPreview | null
  },

  async acceptInvitation(token: string): Promise<string> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('accept_team_invitation', { raw_token: token })
    if (error) throw error
    return data as string
  },

  async listActivityLogs(teamId: string, limit = 40): Promise<ActivityLog[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('activity_logs')
      .select('*, actor:profiles(id, full_name, avatar_url)')
      .eq('team_id', teamId)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data ?? []) as unknown as ActivityLog[]
  },
}
