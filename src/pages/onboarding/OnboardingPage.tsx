// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  User,
  Building2,
  FolderKanban,
  UserPlus,
  Check,
  ArrowRight,
  ArrowLeft,
  Upload,
  Copy,
} from 'lucide-react'
import { NexusLogo } from '@/components/ui/NexusLogo'
import { Button } from '@/components/ui/Button'
import { Avatar } from '@/components/ui/Display'
import { Field, Input, Select, Textarea } from '@/components/ui/FormFields'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { authService } from '@/services/authService'
import { teamService } from '@/services/teamService'
import { projectService } from '@/services/projectService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { PROJECT_STATUSES, PROJECT_STATUS_META, type ProjectStatus, type TeamRole } from '@/types/database'
import { cn } from '@/lib/utils'

const STEPS = [
  { id: 1, label: 'Profile', icon: User },
  { id: 2, label: 'Workspace', icon: Building2 },
  { id: 3, label: 'First Project', icon: FolderKanban },
  { id: 4, label: 'Invite Team', icon: UserPlus },
]

export function OnboardingPage() {
  const { user, profile, refreshProfile, setProfile } = useAuth()
  const { refreshTeams, selectTeam, activeTeam } = useWorkspace()
  const toast = useToast()
  const navigate = useNavigate()

  const [step, setStep] = useState<number>(() => {
    const saved = profile?.onboarding_step ?? 1
    return Math.min(Math.max(saved, 1), 4)
  })
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  // Step 1: Profile
  const [fullName, setFullName] = useState<string>(
    profile?.full_name ||
      (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '')
  )
  const [jobTitle, setJobTitle] = useState<string>(profile?.job_title || '')
  const [bio, setBio] = useState<string>(profile?.bio || '')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url || null)

  // Step 2: Workspace
  const [workspaceName, setWorkspaceName] = useState(activeTeam?.name || '')
  const [workspaceDesc, setWorkspaceDesc] = useState(activeTeam?.description || '')
  const [createdTeamId, setCreatedTeamId] = useState<string | null>(activeTeam?.id || null)
  const [createdTeamName, setCreatedTeamName] = useState<string>(activeTeam?.name || '')

  // Step 3: Initial Project
  const [projectName, setProjectName] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [projectStatus, setProjectStatus] = useState<ProjectStatus>('active')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [dueDate, setDueDate] = useState('')
  const [projectCreated, setProjectCreated] = useState(false)

  // Step 4: Invitations
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<Exclude<TeamRole, 'owner'>>('member')
  const [sentInvites, setSentInvites] = useState<
    Array<{ email: string; role: string; inviteUrl: string; emailSent: boolean }>
  >([])

  // Sync async-loaded profile/workspace values after a page refresh so Step 3 never loses the workspace ID
  useEffect(() => {
    if (activeTeam?.id && !createdTeamId) {
      setCreatedTeamId(activeTeam.id)
      setCreatedTeamName(activeTeam.name)
      setWorkspaceName((prev) => prev || activeTeam.name)
      setWorkspaceDesc((prev) => prev || activeTeam.description || '')
    }
  }, [activeTeam, createdTeamId])

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.full_name || '')
      setJobTitle((prev) => prev || profile.job_title || '')
      setBio((prev) => prev || profile.bio || '')
      setAvatarUrl((prev) => prev || profile.avatar_url || null)
    }
  }, [profile])

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !user) return
    setUploadingAvatar(true)
    try {
      const url = await authService.uploadAvatar(user.id, file)
      setAvatarUrl(url)
      toast.success('Avatar uploaded')
    } catch (err) {
      toast.error('Avatar upload failed', getFriendlyErrorMessage(err))
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleStep1 = async () => {
    if (!user) return
    if (fullName.trim().length < 2) {
      toast.error('Please enter your display name (at least 2 characters).')
      return
    }
    setSaving(true)
    try {
      const updated = await authService.updateProfile(user.id, {
        full_name: fullName.trim(),
        job_title: jobTitle.trim() || null,
        bio: bio.trim() || null,
        onboarding_step: 2,
      })
      setProfile(updated)
      setStep(2)
    } catch (err) {
      toast.error('Failed to save profile', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleStep2 = async () => {
    if (!user) return
    if (createdTeamId) {
      setStep(3)
      return
    }
    if (workspaceName.trim().length < 2) {
      toast.error('Please enter a workspace name (at least 2 characters).')
      return
    }
    setSaving(true)
    try {
      const team = await teamService.createTeam({
        name: workspaceName.trim(),
        description: workspaceDesc.trim() || null,
      })
      setCreatedTeamId(team.id)
      setCreatedTeamName(team.name)
      await refreshTeams()
      selectTeam(team.id)
      await authService.updateProfile(user.id, { onboarding_step: 3 })
      toast.success('Workspace created', `${team.name} is ready.`)
      setStep(3)
    } catch (err) {
      toast.error('Failed to create workspace', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleStep3 = async (skip = false) => {
    if (!user) return
    if (skip || projectCreated) {
      await authService.updateProfile(user.id, { onboarding_step: 4 }).catch(() => {})
      setStep(4)
      return
    }
    if (!createdTeamId) {
      setStep(2)
      return
    }
    if (projectName.trim().length < 2) {
      toast.error('Enter a project name or click Skip for now.')
      return
    }
    if (startDate && dueDate && dueDate < startDate) {
      toast.error('Due date cannot be earlier than start date.')
      return
    }
    setSaving(true)
    try {
      await projectService.createProject(user.id, {
        teamId: createdTeamId,
        name: projectName.trim(),
        description: projectDesc.trim() || null,
        status: projectStatus,
        startDate: startDate || null,
        dueDate: dueDate || null,
      })
      setProjectCreated(true)
      await authService.updateProfile(user.id, { onboarding_step: 4 })
      toast.success('First project created', projectName.trim())
      setStep(4)
    } catch (err) {
      toast.error('Failed to create project', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleInvite = async () => {
    if (!createdTeamId) return
    if (!inviteEmail.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inviteEmail.trim())) {
      toast.error('Enter a valid email address.')
      return
    }
    setSaving(true)
    try {
      const res = await teamService.createInvitation({
        teamId: createdTeamId,
        teamName: createdTeamName || workspaceName || 'Workspace',
        email: inviteEmail.trim(),
        role: inviteRole,
      })
      setSentInvites((prev) => [
        {
          email: res.invitation.email,
          role: res.invitation.role,
          inviteUrl: res.inviteUrl,
          emailSent: res.emailSent,
        },
        ...prev,
      ])
      setInviteEmail('')
      toast.success(
        res.emailSent ? 'Invitation emailed' : 'Invitation link created',
        res.emailSent
          ? `Sent to ${res.invitation.email}`
          : 'Share the generated link manually (email provider not configured).'
      )
    } catch (err) {
      toast.error('Could not create invitation', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const finishOnboarding = async () => {
    if (!user) return
    setSaving(true)
    try {
      await authService.updateProfile(user.id, {
        onboarding_completed: true,
        onboarding_step: 4,
      })
      await refreshProfile()
      await refreshTeams()
      if (createdTeamId) selectTeam(createdTeamId)
      toast.success('Welcome to Nexus', 'Your workspace is ready to go.')
      navigate('/app', { replace: true })
    } catch (err) {
      toast.error('Could not complete setup', getFriendlyErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Invite link copied')
    } catch {
      toast.error('Could not copy link')
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center bg-nx-bg px-4 py-8 sm:px-6">
      <div
        className="nx-ambient-blob pointer-events-none fixed top-0 left-1/4 h-96 w-96 rounded-full bg-violet-600/12 blur-[120px]"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl space-y-8">
        <div className="flex items-center justify-between">
          <NexusLogo size="md" />
          <span className="text-xs font-medium text-nx-muted">Step {step} of 4</span>
        </div>

        {/* Progress Stepper */}
        <ol className="grid grid-cols-4 gap-2" aria-label="Onboarding progress">
          {STEPS.map((s) => {
            const Icon = s.icon
            const isCompleted = step > s.id
            const isCurrent = step === s.id
            return (
              <li key={s.id} className="space-y-2">
                <div
                  className={cn(
                    'h-1.5 w-full rounded-full transition-colors duration-300',
                    isCompleted || isCurrent ? 'bg-violet-500' : 'bg-nx-elevated'
                  )}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (s.id < step) setStep(s.id)
                  }}
                  disabled={s.id > step}
                  className={cn(
                    'flex items-center gap-1.5 text-left text-xs font-medium transition-colors',
                    isCurrent
                      ? 'text-nx-text'
                      : isCompleted
                        ? 'text-violet-400 hover:text-violet-300'
                        : 'cursor-default text-nx-muted/70'
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <div className="nx-card overflow-hidden rounded-2xl p-6 sm:p-8">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold text-nx-text">
                    Set up your profile
                  </h1>
                  <p className="mt-1 text-sm text-nx-muted">
                    Help your teammates recognize you across projects and tasks.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <Avatar
                    src={avatarUrl}
                    name={fullName}
                    email={user?.email}
                    id={user?.id || 'me'}
                    size="xl"
                  />
                  <div className="space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-nx-border bg-nx-elevated px-3.5 py-2 text-xs font-medium text-nx-text transition-colors hover:border-violet-500/40">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingAvatar ? 'Uploading...' : 'Upload photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="sr-only"
                        disabled={uploadingAvatar}
                        onChange={handleAvatarChange}
                      />
                    </label>
                    <p className="text-[11px] text-nx-muted">PNG, JPG, WebP, or GIF up to 5 MB.</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <Field label="Display name" htmlFor="ob-name" required>
                    <Input
                      id="ob-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                    />
                  </Field>
                  <Field label="Role / Title (optional)" htmlFor="ob-title">
                    <Input
                      id="ob-title"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="e.g. Product Engineer, Designer, Team Lead"
                    />
                  </Field>
                  <Field label="Bio (optional)" htmlFor="ob-bio">
                    <Textarea
                      id="ob-bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="A short line about what you work on..."
                      rows={3}
                    />
                  </Field>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    loading={saving}
                    onClick={handleStep1}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Continue
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold text-nx-text">
                    Create your workspace
                  </h1>
                  <p className="mt-1 text-sm text-nx-muted">
                    A workspace holds your team, projects, Kanban boards, and analytics. You&apos;ll
                    automatically be assigned as the Owner.
                  </p>
                </div>

                <div className="space-y-4">
                  <Field label="Workspace name" htmlFor="ob-ws-name" required>
                    <Input
                      id="ob-ws-name"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="e.g. Orbit Studio, Engineering Core, Personal HQ"
                      disabled={Boolean(createdTeamId)}
                    />
                  </Field>
                  <Field label="Description (optional)" htmlFor="ob-ws-desc">
                    <Textarea
                      id="ob-ws-desc"
                      value={workspaceDesc}
                      onChange={(e) => setWorkspaceDesc(e.target.value)}
                      placeholder="What does this team build or manage?"
                      rows={3}
                      disabled={Boolean(createdTeamId)}
                    />
                  </Field>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button
                    variant="ghost"
                    leftIcon={<ArrowLeft className="h-4 w-4" />}
                    onClick={() => setStep(1)}
                  >
                    Back
                  </Button>
                  <Button
                    loading={saving}
                    onClick={handleStep2}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    {createdTeamId ? 'Next step' : 'Create workspace'}
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold text-nx-text">
                    Launch your first project
                  </h1>
                  <p className="mt-1 text-sm text-nx-muted">
                    Create a project inside <strong className="text-nx-text">{createdTeamName || 'your workspace'}</strong>, or skip and add one later.
                  </p>
                </div>

                <div className="space-y-4">
                  <Field label="Project name" htmlFor="ob-proj-name">
                    <Input
                      id="ob-proj-name"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g. Website Redesign, Q1 Product Launch"
                      disabled={projectCreated}
                    />
                  </Field>
                  <Field label="Description (optional)" htmlFor="ob-proj-desc">
                    <Textarea
                      id="ob-proj-desc"
                      value={projectDesc}
                      onChange={(e) => setProjectDesc(e.target.value)}
                      placeholder="Outline key goals or deliverables..."
                      rows={3}
                      disabled={projectCreated}
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Status" htmlFor="ob-proj-status">
                      <Select
                        id="ob-proj-status"
                        value={projectStatus}
                        onChange={(e) => setProjectStatus(e.target.value as ProjectStatus)}
                        disabled={projectCreated}
                      >
                        {PROJECT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {PROJECT_STATUS_META[s].label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Start date" htmlFor="ob-proj-start">
                      <Input
                        id="ob-proj-start"
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        disabled={projectCreated}
                      />
                    </Field>
                    <Field label="Due date" htmlFor="ob-proj-due">
                      <Input
                        id="ob-proj-due"
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        disabled={projectCreated}
                      />
                    </Field>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    variant="ghost"
                    leftIcon={<ArrowLeft className="h-4 w-4" />}
                    onClick={() => setStep(2)}
                  >
                    Back
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" onClick={() => handleStep3(true)} disabled={saving}>
                      Skip for now
                    </Button>
                    <Button
                      loading={saving}
                      onClick={() => handleStep3(false)}
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      {projectCreated ? 'Continue' : 'Create project'}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold text-nx-text">
                    Invite your team
                  </h1>
                  <p className="mt-1 text-sm text-nx-muted">
                    Send invitations now or skip and invite collaborators anytime from Teams.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <Field label="Email address" htmlFor="ob-invite-email" className="flex-1">
                    <Input
                      id="ob-invite-email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="teammate@company.com"
                    />
                  </Field>
                  <Field label="Role" htmlFor="ob-invite-role" className="sm:w-36">
                    <Select
                      id="ob-invite-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as 'admin' | 'member')}
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </Select>
                  </Field>
                  <Button
                    variant="secondary"
                    loading={saving}
                    onClick={handleInvite}
                    disabled={!createdTeamId}
                  >
                    Invite
                  </Button>
                </div>

                {sentInvites.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-nx-muted">Invitations created</p>
                    {sentInvites.map((inv) => (
                      <div
                        key={inv.inviteUrl}
                        className="flex items-center justify-between gap-3 rounded-xl border border-nx-border bg-nx-bg-secondary px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-nx-text">{inv.email}</p>
                          <p className="text-[11px] text-nx-muted">
                            {inv.role} · {inv.emailSent ? 'Email sent' : 'Copy link to share'}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => copyLink(inv.inviteUrl)}
                        >
                          Copy
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Button
                    variant="ghost"
                    leftIcon={<ArrowLeft className="h-4 w-4" />}
                    onClick={() => setStep(3)}
                  >
                    Back
                  </Button>
                  <Button
                    loading={saving}
                    onClick={finishOnboarding}
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Enter dashboard
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
