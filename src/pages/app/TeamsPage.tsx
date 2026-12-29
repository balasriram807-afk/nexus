// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Copy,
  Mail,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
  Clock,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Avatar, Badge, Card, RoleBadge } from '@/components/ui/Display'
import { Field, Input, Select } from '@/components/ui/FormFields'
import { EmptyState, ErrorState, PageTransition, Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { teamService } from '@/services/teamService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { describeActivityAction, formatRelativeDate, formatShortDate } from '@/lib/utils'
import { invitationSchema, type InvitationFormValues } from '@/lib/validation'
import type { TeamMember, TeamRole } from '@/types/database'

export function TeamsPage() {
  const { user } = useAuth()
  const { activeTeam, activeTeamId, isAdminOrOwner, isOwner, refreshTeams } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const [inviteOpen, setInviteOpen] = useState(false)
  const [lastInviteResult, setLastInviteResult] = useState<{
    email: string
    inviteUrl: string
    emailSent: boolean
    emailNotice?: string
  } | null>(null)
  const [removingMember, setRemovingMember] = useState<TeamMember | null>(null)
  const [removing, setRemoving] = useState(false)

  const isInviteOpen = inviteOpen || (searchParams.get('invite') === '1' && isAdminOrOwner)

  const closeInvite = () => {
    setInviteOpen(false)
    if (searchParams.get('invite') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('invite')
      setSearchParams(next, { replace: true })
    }
  }

  const membersQuery = useQuery({
    queryKey: ['team-members', activeTeamId],
    queryFn: () => teamService.listMembers(activeTeamId!),
    enabled: Boolean(activeTeamId),
  })

  const invitationsQuery = useQuery({
    queryKey: ['team-invitations', activeTeamId],
    queryFn: () => teamService.listInvitations(activeTeamId!),
    enabled: Boolean(activeTeamId && isAdminOrOwner),
  })

  const activityQuery = useQuery({
    queryKey: ['activity-logs', activeTeamId],
    queryFn: () => teamService.listActivityLogs(activeTeamId!, 15),
    enabled: Boolean(activeTeamId),
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InvitationFormValues>({
    resolver: zodResolver(invitationSchema),
    defaultValues: { email: '', role: 'member' },
  })

  const onInvite = async (values: InvitationFormValues) => {
    if (!activeTeam) return
    try {
      const res = await teamService.createInvitation({
        teamId: activeTeam.id,
        teamName: activeTeam.name,
        email: values.email,
        role: values.role,
      })
      setLastInviteResult({
        email: res.invitation.email,
        inviteUrl: res.inviteUrl,
        emailSent: res.emailSent,
        emailNotice: res.emailNotice,
      })
      reset({ email: '', role: 'member' })
      void queryClient.invalidateQueries({ queryKey: ['team-invitations', activeTeamId] })
      void queryClient.invalidateQueries({ queryKey: ['activity-logs', activeTeamId] })
      toast.success(
        res.emailSent ? 'Invitation sent via email' : 'Invitation created',
        res.emailSent ? res.invitation.email : 'Copy the secure invite link to share it.'
      )
    } catch (err) {
      toast.error('Could not create invitation', getFriendlyErrorMessage(err))
    }
  }

  const handleRoleChange = async (member: TeamMember, role: Exclude<TeamRole, 'owner'>) => {
    if (!activeTeamId || !user) return
    try {
      await teamService.updateMemberRole(activeTeamId, member.id, user.id, role)
      void queryClient.invalidateQueries({ queryKey: ['team-members', activeTeamId] })
      void queryClient.invalidateQueries({ queryKey: ['activity-logs', activeTeamId] })
      toast.success('Role updated', `${member.profile?.full_name || 'Member'} is now ${role}.`)
    } catch (err) {
      toast.error('Role update failed', getFriendlyErrorMessage(err))
    }
  }

  const handleRemoveMember = async () => {
    if (!removingMember || !activeTeamId || !user) return
    setRemoving(true)
    try {
      await teamService.removeMember(activeTeamId, removingMember.id, user.id)
      setRemovingMember(null)
      void queryClient.invalidateQueries({ queryKey: ['team-members', activeTeamId] })
      void refreshTeams()
      toast.success('Member removed')
    } catch (err) {
      toast.error('Could not remove member', getFriendlyErrorMessage(err))
    } finally {
      setRemoving(false)
    }
  }

  const handleCancelInvite = async (id: string, email: string) => {
    if (!activeTeamId || !user) return
    try {
      await teamService.cancelInvitation(activeTeamId, id, user.id, email)
      void queryClient.invalidateQueries({ queryKey: ['team-invitations', activeTeamId] })
      toast.success('Invitation cancelled')
    } catch (err) {
      toast.error('Could not cancel invitation', getFriendlyErrorMessage(err))
    }
  }

  const copyInviteUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Invite link copied to clipboard')
    } catch {
      toast.error('Could not copy link')
    }
  }

  const members = membersQuery.data ?? []
  const invitations = invitationsQuery.data ?? []
  const activities = activityQuery.data ?? []

  if (!activeTeam) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6" />}
        title="No active workspace"
        description="Create or join a workspace to manage members and roles."
      />
    )
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">
            {activeTeam.name}
          </h1>
          <p className="mt-1 text-sm text-nx-muted">
            {activeTeam.description || 'Manage team members, roles, invitations, and workspace activity.'}
          </p>
        </div>
        {isAdminOrOwner && (
          <Button
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={() => {
              setLastInviteResult(null)
              setInviteOpen(true)
            }}
          >
            Invite Member
          </Button>
        )}
      </div>

      {/* Role Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { role: 'Owner', desc: 'Full workspace control, role management & workspace deletion.' },
          { role: 'Admin', desc: 'Manage projects, tasks, invitations & member access.' },
          { role: 'Member', desc: 'View projects, manage tasks, upload files & comment.' },
        ].map((r) => (
          <div key={r.role} className="nx-card flex items-start gap-3 rounded-2xl p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
            <div>
              <p className="text-xs font-semibold text-nx-text">{r.role}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-nx-muted">{r.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Members Table */}
      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-nx-border px-5 py-4">
          <h2 className="font-display text-base font-semibold text-nx-text">
            Members ({members.length})
          </h2>
        </div>
        {membersQuery.isLoading ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : membersQuery.isError ? (
          <div className="p-5">
            <ErrorState
              description={getFriendlyErrorMessage(membersQuery.error)}
              onRetry={() => void membersQuery.refetch()}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-nx-border bg-nx-bg-secondary/60 text-[11px] font-semibold tracking-wider text-nx-muted uppercase">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nx-border">
                {members.map((member) => {
                  const isSelf = member.user_id === user?.id
                  const canEditRole = isOwner && !isSelf && member.role !== 'owner'
                  const canRemove =
                    !isSelf &&
                    ((isOwner && member.role !== 'owner') ||
                      (isAdminOrOwner && member.role === 'member'))

                  return (
                    <tr key={member.id} className="hover:bg-nx-elevated/35">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            src={member.profile?.avatar_url}
                            name={member.profile?.full_name}
                            email={member.profile?.email}
                            id={member.user_id}
                          />
                          <div>
                            <p className="font-semibold text-nx-text">
                              {member.profile?.full_name || 'Member'}{' '}
                              {isSelf && (
                                <span className="text-[11px] font-normal text-nx-muted">(You)</span>
                              )}
                            </p>
                            <p className="text-xs text-nx-muted">{member.profile?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {canEditRole ? (
                          <Select
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(member, e.target.value as 'admin' | 'member')
                            }
                            className="h-8 w-28 text-xs"
                            aria-label={`Role for ${member.profile?.full_name}`}
                          >
                            <option value="member">Member</option>
                            <option value="admin">Admin</option>
                          </Select>
                        ) : (
                          <RoleBadge role={member.role} />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-nx-muted">
                        {formatShortDate(member.joined_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {canRemove ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-rose-400 hover:bg-rose-500/10"
                            onClick={() => setRemovingMember(member)}
                            aria-label={`Remove ${member.profile?.full_name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-nx-muted/60">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Invitations (Admins & Owners only) */}
      {isAdminOrOwner && (
        <Card className="p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-nx-border px-5 py-4">
            <h2 className="font-display text-base font-semibold text-nx-text">
              Invitations ({invitations.length})
            </h2>
          </div>
          {invitations.length === 0 ? (
            <div className="p-6 text-center text-xs text-nx-muted">
              No invitations created yet. Token hashes are never exposed to the client.
            </div>
          ) : (
            <div className="divide-y divide-nx-border">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-violet-400" />
                    <div>
                      <p className="text-sm font-medium text-nx-text">{inv.email}</p>
                      <p className="text-[11px] text-nx-muted">
                        Role: <span className="capitalize">{inv.role}</span> · Expires{' '}
                        {formatShortDate(inv.expires_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        inv.status === 'accepted'
                          ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-400'
                          : inv.status === 'pending'
                            ? 'border-amber-500/30 bg-amber-500/12 text-amber-400'
                            : 'border-zinc-500/30 bg-zinc-500/12 text-zinc-400'
                      }
                    >
                      {inv.status}
                    </Badge>
                    {inv.status === 'pending' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-400 hover:bg-rose-500/10"
                        leftIcon={<XCircle className="h-3.5 w-3.5" />}
                        onClick={() => handleCancelInvite(inv.id, inv.email)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Team Activity */}
      <Card>
        <h2 className="mb-4 font-display text-base font-semibold text-nx-text">Team Activity</h2>
        {activities.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-6 text-xs text-nx-muted">
            <Clock className="h-4 w-4" /> No workspace activity recorded yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {activities.map((act) => (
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

      {/* Invite Modal */}
      <Modal
        open={isInviteOpen}
        onClose={closeInvite}
        title="Invite a team member"
        description="Creates a secure SHA-256 hashed invitation valid for 7 days."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeInvite}>
              Close
            </Button>
            <Button size="sm" loading={isSubmitting} onClick={handleSubmit(onInvite)}>
              Create invitation
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <form onSubmit={handleSubmit(onInvite)} className="space-y-4" noValidate>
            <Field label="Email address" htmlFor="inv-email" error={errors.email?.message} required>
              <Input
                id="inv-email"
                type="email"
                placeholder="colleague@company.com"
                error={Boolean(errors.email)}
                {...register('email')}
              />
            </Field>
            <Field label="Role" htmlFor="inv-role" error={errors.role?.message}>
              <Select id="inv-role" {...register('role')}>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </Select>
            </Field>
          </form>

          {lastInviteResult && (
            <div className="space-y-2.5 rounded-xl border border-violet-500/30 bg-violet-500/8 p-3.5">
              <p className="text-xs font-semibold text-nx-text">
                Invite link ready for {lastInviteResult.email}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={lastInviteResult.inviteUrl}
                  className="h-8 flex-1 rounded-lg border border-nx-border bg-nx-bg-secondary px-2.5 font-mono text-[11px] text-nx-text"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => copyInviteUrl(lastInviteResult.inviteUrl)}
                >
                  Copy
                </Button>
              </div>
              {!lastInviteResult.emailSent && lastInviteResult.emailNotice && (
                <p className="flex items-start gap-1.5 text-[11px] text-amber-300">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {lastInviteResult.emailNotice}
                </p>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title="Remove member?"
        description={`Remove ${removingMember?.profile?.full_name || 'this member'} from ${activeTeam.name}? They will immediately lose access to workspace projects and files.`}
        confirmLabel="Remove member"
      />
    </PageTransition>
  )
}
