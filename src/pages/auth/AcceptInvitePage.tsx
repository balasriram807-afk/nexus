// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Users, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { RoleBadge } from '@/components/ui/Display'
import { Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { teamService } from '@/services/teamService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { formatShortDate } from '@/lib/utils'
import type { InvitationPreview } from '@/types/database'

export function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>()
  const { user, isConfigured } = useAuth()
  const { refreshTeams, selectTeam } = useWorkspace()
  const toast = useToast()
  const navigate = useNavigate()

  const [preview, setPreview] = useState<InvitationPreview | null>(null)
  const [loading, setLoading] = useState(Boolean(token && isConfigured))
  const [accepting, setAccepting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!token || !isConfigured) {
      return
    }
    teamService
      .getInvitationPreview(token)
      .then((res) => {
        if (!res) setError('This invitation link is invalid or has been removed.')
        else setPreview(res)
      })
      .catch((err) => setError(getFriendlyErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [token, isConfigured])

  const handleAccept = async () => {
    if (!token) return
    setAccepting(true)
    setError(null)
    try {
      const teamId = await teamService.acceptInvitation(token)
      await refreshTeams()
      selectTeam(teamId)
      toast.success('Invitation accepted', `You joined ${preview?.team_name ?? 'the workspace'}.`)
      navigate('/app', { replace: true })
    } catch (err) {
      setError(getFriendlyErrorMessage(err))
    } finally {
      setAccepting(false)
    }
  }

  return (
    <AuthLayout
      title="Workspace invitation"
      subtitle="Join your team inside Nexus."
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : error && !preview ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/12 text-rose-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-sm text-nx-muted">{error}</p>
          <Link to="/app">
            <Button variant="secondary" className="w-full">
              Go to Nexus
            </Button>
          </Link>
        </div>
      ) : preview ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/12 text-violet-400">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-base font-semibold text-nx-text">
                    {preview.team_name}
                  </p>
                  <p className="text-xs text-nx-muted">Invited {preview.email}</p>
                </div>
              </div>
              <RoleBadge role={preview.role} />
            </div>
            <p className="mt-3 text-xs text-nx-muted">
              Status: <span className="font-medium capitalize text-nx-text">{preview.status}</span> · Expires{' '}
              {formatShortDate(preview.expires_at)}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300" role="alert">
              {error}
            </div>
          )}

          {preview.status === 'pending' ? (
            user ? (
              <Button
                className="w-full"
                size="lg"
                loading={accepting}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={handleAccept}
              >
                Accept invitation & join workspace
              </Button>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-nx-muted">
                  Sign in or create an account using <strong className="text-nx-text">{preview.email}</strong> to accept this invite.
                </p>
                <Link to="/login" state={{ from: `/invite/${token}` }}>
                  <Button className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Sign in to accept
                  </Button>
                </Link>
              </div>
            )
          ) : (
            <p className="text-center text-xs text-nx-muted">
              This invitation is {preview.status} and cannot be accepted.
            </p>
          )}
        </div>
      ) : null}
    </AuthLayout>
  )
}
