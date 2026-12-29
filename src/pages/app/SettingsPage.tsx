// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bell,
  Building2,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  Shield,
  Sun,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Avatar, Card, RoleBadge } from '@/components/ui/Display'
import { Field, Input, Textarea } from '@/components/ui/FormFields'
import { PageTransition } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useToast } from '@/contexts/ToastContext'
import { authService } from '@/services/authService'
import { teamService } from '@/services/teamService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { cn, formatShortDate } from '@/lib/utils'

const SETTINGS_TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'account', label: 'Account', icon: KeyRound },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'workspace', label: 'Workspace', icon: Building2 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'security', label: 'Security', icon: Shield },
] as const

type SettingsTab = (typeof SETTINGS_TABS)[number]['id']

export function SettingsPage() {
  const { user, profile, refreshProfile, setProfile, signOut } = useAuth()
  const { activeTeam, isAdminOrOwner, isOwner, refreshTeams } = useWorkspace()
  const { theme, setTheme, reducedMotion, setReducedMotion } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()

  const [tab, setTab] = useState<SettingsTab>('profile')
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [confirmDeleteTeam, setConfirmDeleteTeam] = useState(false)

  // Profile form state (draft override falls back cleanly to live server profile)
  const [profileDraft, setProfileDraft] = useState<{
    fullName?: string
    jobTitle?: string
    bio?: string
  }>({})
  const fullName = profileDraft.fullName ?? profile?.full_name ?? ''
  const jobTitle = profileDraft.jobTitle ?? profile?.job_title ?? ''
  const bio = profileDraft.bio ?? profile?.bio ?? ''

  // Workspace form state
  const [teamDraft, setTeamDraft] = useState<{
    teamId?: string
    name?: string
    description?: string
  }>({})
  const teamDraftActive = teamDraft.teamId === activeTeam?.id
  const teamName = (teamDraftActive ? teamDraft.name : undefined) ?? activeTeam?.name ?? ''
  const teamDesc = (teamDraftActive ? teamDraft.description : undefined) ?? activeTeam?.description ?? ''

  // Notification prefs
  const prefsQuery = useQuery({
    queryKey: ['user-preferences', user?.id],
    queryFn: () => authService.getPreferences(user!.id),
    enabled: Boolean(user),
  })
  const [prefsDraft, setPrefsDraft] = useState<{
    notify_task_assigned?: boolean
    notify_comments?: boolean
    notify_status_changes?: boolean
    notify_deadlines?: boolean
    email_notifications?: boolean
  }>({})
  const notifAssigned = prefsDraft.notify_task_assigned ?? prefsQuery.data?.notify_task_assigned ?? true
  const notifComments = prefsDraft.notify_comments ?? prefsQuery.data?.notify_comments ?? true
  const notifStatus = prefsDraft.notify_status_changes ?? prefsQuery.data?.notify_status_changes ?? true
  const notifDeadlines = prefsDraft.notify_deadlines ?? prefsQuery.data?.notify_deadlines ?? true
  const emailNotifs = prefsDraft.email_notifications ?? prefsQuery.data?.email_notifications ?? false

  const handleSaveProfile = async () => {
    if (!user) return
    if (fullName.trim().length < 2) {
      toast.error('Display name must be at least 2 characters.')
      return
    }
    setSaving(true)
    try {
      const updated = await authService.updateProfile(user.id, {
        full_name: fullName.trim(),
        job_title: jobTitle.trim() || null,
        bio: bio.trim() || null,
      })
      setProfile(updated)
      toast.success('Profile updated')
    } catch (err) {
      toast.error('Could not save profile', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingAvatar(true)
    try {
      await authService.uploadAvatar(user.id, file)
      await refreshProfile()
      toast.success('Avatar updated')
    } catch (err) {
      toast.error('Avatar upload failed', getFriendlyErrorMessage(err))
    } finally {
      setUploadingAvatar(false)
      e.target.value = ''
    }
  }

  const handlePasswordReset = async () => {
    if (!user?.email) return
    setSaving(true)
    try {
      await authService.requestPasswordReset(user.email)
      toast.success('Password reset link sent', `Check ${user.email}`)
    } catch (err) {
      toast.error('Could not send reset email', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveWorkspace = async () => {
    if (!activeTeam || !user) return
    if (teamName.trim().length < 2) {
      toast.error('Workspace name must be at least 2 characters.')
      return
    }
    setSaving(true)
    try {
      await teamService.updateTeam(activeTeam.id, user.id, {
        name: teamName.trim(),
        description: teamDesc.trim() || null,
      })
      await refreshTeams()
      toast.success('Workspace updated')
    } catch (err) {
      toast.error('Could not update workspace', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteWorkspace = async () => {
    if (!activeTeam) return
    setSaving(true)
    try {
      await teamService.deleteTeam(activeTeam.id)
      setConfirmDeleteTeam(false)
      await refreshTeams()
      toast.success('Workspace deleted')
      navigate('/app', { replace: true })
    } catch (err) {
      toast.error('Could not delete workspace', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSaveNotifications = async () => {
    if (!user) return
    setSaving(true)
    try {
      await authService.upsertPreferences(user.id, {
        theme,
        reduced_motion: reducedMotion,
        notify_task_assigned: notifAssigned,
        notify_comments: notifComments,
        notify_status_changes: notifStatus,
        notify_deadlines: notifDeadlines,
        email_notifications: emailNotifs,
      })
      toast.success('Preferences saved')
    } catch (err) {
      toast.error('Could not save preferences', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <PageTransition className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-nx-text sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-nx-muted">
          Manage your profile, workspace, appearance, notifications, and security.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        {/* Vertical Tabs */}
        <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Settings sections">
          {SETTINGS_TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn(
                'flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                tab === id
                  ? 'border border-violet-500/30 bg-violet-500/14 text-nx-text'
                  : 'text-nx-muted hover:bg-nx-card hover:text-nx-text'
              )}
            >
              <Icon className={cn('h-4 w-4', tab === id && 'text-violet-400')} />
              {label}
            </button>
          ))}
        </nav>

        {/* Active Panel */}
        <Card className="space-y-6">
          {tab === 'profile' && (
            <>
              <div>
                <h2 className="font-display text-lg font-semibold text-nx-text">Profile</h2>
                <p className="text-xs text-nx-muted">Visible to teammates inside shared workspaces.</p>
              </div>
              <div className="flex items-center gap-4">
                <Avatar
                  src={profile?.avatar_url}
                  name={fullName}
                  email={user?.email}
                  id={user?.id || 'me'}
                  size="xl"
                />
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-nx-border bg-nx-elevated px-3.5 py-2 text-xs font-medium text-nx-text hover:border-violet-500/40">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingAvatar ? 'Uploading...' : 'Change avatar'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="sr-only"
                      disabled={uploadingAvatar}
                      onChange={handleAvatarChange}
                    />
                  </label>
                  <p className="text-[11px] text-nx-muted">Max 5 MB · Stored in Supabase Storage</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Display name" htmlFor="st-name" required>
                  <Input
                    id="st-name"
                    value={fullName}
                    onChange={(e) => setProfileDraft((d) => ({ ...d, fullName: e.target.value }))}
                  />
                </Field>
                <Field label="Job title / Role" htmlFor="st-title">
                  <Input
                    id="st-title"
                    value={jobTitle}
                    onChange={(e) => setProfileDraft((d) => ({ ...d, jobTitle: e.target.value }))}
                    placeholder="e.g. Full-Stack Engineer"
                  />
                </Field>
              </div>
              <Field label="Bio" htmlFor="st-bio">
                <Textarea
                  id="st-bio"
                  value={bio}
                  onChange={(e) => setProfileDraft((d) => ({ ...d, bio: e.target.value }))}
                  rows={3}
                  placeholder="Tell your team what you work on..."
                />
              </Field>
              <div className="flex justify-end">
                <Button loading={saving} onClick={handleSaveProfile}>
                  Save profile
                </Button>
              </div>
            </>
          )}

          {tab === 'account' && (
            <>
              <div>
                <h2 className="font-display text-lg font-semibold text-nx-text">Account</h2>
                <p className="text-xs text-nx-muted">Your authentication identity and session controls.</p>
              </div>
              <div className="space-y-4">
                <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
                  <p className="text-xs text-nx-muted">Email address</p>
                  <p className="mt-1 text-sm font-medium text-nx-text">{user?.email}</p>
                </div>
                <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
                  <p className="text-xs text-nx-muted">Account created</p>
                  <p className="mt-1 text-sm font-medium text-nx-text">
                    {formatShortDate(user?.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" loading={saving} onClick={handlePasswordReset}>
                    Send password reset email
                  </Button>
                  <Button
                    variant="danger"
                    leftIcon={<LogOut className="h-4 w-4" />}
                    onClick={handleSignOut}
                  >
                    Log out
                  </Button>
                </div>
              </div>
            </>
          )}

          {tab === 'appearance' && (
            <>
              <div>
                <h2 className="font-display text-lg font-semibold text-nx-text">Appearance</h2>
                <p className="text-xs text-nx-muted">
                  Choose your preferred theme and animation comfort. Saved automatically in your browser.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
                    theme === 'dark'
                      ? 'border-violet-500 bg-violet-500/12'
                      : 'border-nx-border bg-nx-bg-secondary hover:border-violet-500/40'
                  )}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B0D14] text-violet-400">
                    <Moon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-nx-text">Dark Mode</p>
                    <p className="text-xs text-nx-muted">Signature Nexus midnight palette</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
                    theme === 'light'
                      ? 'border-violet-500 bg-violet-500/12'
                      : 'border-nx-border bg-nx-bg-secondary hover:border-violet-500/40'
                  )}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-violet-600 shadow">
                    <Sun className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-nx-text">Light Mode</p>
                    <p className="text-xs text-nx-muted">Clean high-contrast daylight theme</p>
                  </div>
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
                <div>
                  <p className="text-sm font-semibold text-nx-text">Reduce motion</p>
                  <p className="text-xs text-nx-muted">
                    Minimize decorative animations, ambient movement, and transitions.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => setReducedMotion(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
              </label>
            </>
          )}

          {tab === 'workspace' && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-nx-text">Workspace</h2>
                  <p className="text-xs text-nx-muted">
                    Manage active workspace details and ownership.
                  </p>
                </div>
                {activeTeam?.role && <RoleBadge role={activeTeam.role} />}
              </div>
              {activeTeam ? (
                <div className="space-y-4">
                  <Field label="Workspace name" htmlFor="ws-name">
                    <Input
                      id="ws-name"
                      value={teamName}
                      onChange={(e) =>
                        setTeamDraft((d) => ({
                          ...(d.teamId === activeTeam.id ? d : {}),
                          teamId: activeTeam.id,
                          name: e.target.value,
                        }))
                      }
                      disabled={!isAdminOrOwner}
                    />
                  </Field>
                  <Field label="Description" htmlFor="ws-desc">
                    <Textarea
                      id="ws-desc"
                      value={teamDesc}
                      onChange={(e) =>
                        setTeamDraft((d) => ({
                          ...(d.teamId === activeTeam.id ? d : {}),
                          teamId: activeTeam.id,
                          description: e.target.value,
                        }))
                      }
                      rows={3}
                      disabled={!isAdminOrOwner}
                    />
                  </Field>
                  {isAdminOrOwner && (
                    <div className="flex justify-end">
                      <Button loading={saving} onClick={handleSaveWorkspace}>
                        Save workspace
                      </Button>
                    </div>
                  )}

                  {isOwner && (
                    <div className="mt-6 rounded-2xl border border-rose-500/30 bg-rose-500/6 p-4">
                      <h3 className="text-sm font-semibold text-rose-400">Danger Zone</h3>
                      <p className="mt-1 text-xs text-nx-muted">
                        Deleting this workspace permanently removes all projects, tasks, comments,
                        memberships, and activity logs.
                      </p>
                      <Button
                        variant="danger"
                        size="sm"
                        className="mt-3"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setConfirmDeleteTeam(true)}
                      >
                        Delete workspace
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-nx-muted">No active workspace selected.</p>
              )}
            </>
          )}

          {tab === 'notifications' && (
            <>
              <div>
                <h2 className="font-display text-lg font-semibold text-nx-text">Notifications</h2>
                <p className="text-xs text-nx-muted">
                  Configure in-app notification preferences. Email delivery requires configuring an
                  email provider (e.g. Resend) in Supabase Edge Function secrets.
                </p>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Task assignments', desc: 'Notify me when a task is assigned to me', val: notifAssigned, set: (v: boolean) => setPrefsDraft((d) => ({ ...d, notify_task_assigned: v })) },
                  { label: 'Comments', desc: 'Notify me when someone comments on my tasks', val: notifComments, set: (v: boolean) => setPrefsDraft((d) => ({ ...d, notify_comments: v })) },
                  { label: 'Status changes', desc: 'Notify me when assigned tasks move across columns', val: notifStatus, set: (v: boolean) => setPrefsDraft((d) => ({ ...d, notify_status_changes: v })) },
                  { label: 'Deadlines', desc: 'Highlight upcoming and overdue deadlines', val: notifDeadlines, set: (v: boolean) => setPrefsDraft((d) => ({ ...d, notify_deadlines: v })) },
                  { label: 'Email digest (structure ready)', desc: 'Requires RESEND_API_KEY configuration in Supabase Edge Functions', val: emailNotifs, set: (v: boolean) => setPrefsDraft((d) => ({ ...d, email_notifications: v })) },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-nx-border bg-nx-bg-secondary p-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-nx-text">{item.label}</p>
                      <p className="text-xs text-nx-muted">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="h-4 w-4 accent-violet-500"
                    />
                  </label>
                ))}
              </div>
              <div className="flex justify-end">
                <Button loading={saving} onClick={handleSaveNotifications}>
                  Save preferences
                </Button>
              </div>
            </>
          )}

          {tab === 'security' && (
            <>
              <div>
                <h2 className="font-display text-lg font-semibold text-nx-text">Security</h2>
                <p className="text-xs text-nx-muted">Session protection and authentication details.</p>
              </div>
              <div className="space-y-3 text-xs text-nx-muted">
                <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
                  <p className="font-semibold text-nx-text">Session status</p>
                  <p className="mt-1">
                    Active Supabase Auth session with automatic token refresh enabled.
                  </p>
                  <p className="mt-1 font-mono text-[11px]">
                    Email verified: {user?.email_confirmed_at ? 'Yes' : 'Pending'}
                  </p>
                </div>
                <div className="rounded-xl border border-nx-border bg-nx-bg-secondary p-4">
                  <p className="font-semibold text-nx-text">Database protection</p>
                  <p className="mt-1">
                    All workspace queries and storage objects are protected by PostgreSQL Row Level
                    Security policies.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Button variant="secondary" loading={saving} onClick={handlePasswordReset}>
                    Reset password
                  </Button>
                  <Button
                    variant="danger"
                    leftIcon={<LogOut className="h-4 w-4" />}
                    onClick={handleSignOut}
                  >
                    Sign out of session
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDeleteTeam}
        onClose={() => setConfirmDeleteTeam(false)}
        onConfirm={handleDeleteWorkspace}
        loading={saving}
        title="Delete workspace permanently?"
        description={`"${activeTeam?.name}" and all of its projects, tasks, and comments will be permanently deleted. This cannot be undone.`}
        confirmLabel="Delete workspace"
      />
    </PageTransition>
  )
}
