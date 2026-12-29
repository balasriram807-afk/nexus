// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/FormFields'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { projectService } from '@/services/projectService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { projectSchema, type ProjectFormValues } from '@/lib/validation'
import { PROJECT_STATUSES, PROJECT_STATUS_META, type Project } from '@/types/database'

interface ProjectFormModalProps {
  open: boolean
  onClose: () => void
  teamId: string
  project?: Project | null
  onSaved: (project: Project) => void
}

export function ProjectFormModal({
  open,
  onClose,
  teamId,
  project,
  onSaved,
}: ProjectFormModalProps) {
  const { user } = useAuth()
  const toast = useToast()
  const isEditing = Boolean(project)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: '',
      description: '',
      teamId,
      status: 'planning',
      startDate: '',
      dueDate: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        name: project?.name ?? '',
        description: project?.description ?? '',
        teamId: project?.team_id ?? teamId,
        status: project?.status ?? 'active',
        startDate: (project?.start_date ?? '').slice(0, 10),
        dueDate: (project?.due_date ?? '').slice(0, 10),
      })
    }
  }, [open, project, teamId, reset])

  const onSubmit = async (values: ProjectFormValues) => {
    if (!user) return
    try {
      const saved = project
        ? await projectService.updateProject(project.id, project.team_id, user.id, {
            name: values.name.trim(),
            description: values.description?.trim() || null,
            status: values.status,
            start_date: values.startDate || null,
            due_date: values.dueDate || null,
          })
        : await projectService.createProject(user.id, {
            teamId: values.teamId,
            name: values.name,
            description: values.description,
            status: values.status,
            startDate: values.startDate,
            dueDate: values.dueDate,
          })
      toast.success(isEditing ? 'Project updated' : 'Project created', saved.name)
      onSaved(saved)
      onClose()
    } catch (err) {
      toast.error(
        isEditing ? 'Could not update project' : 'Could not create project',
        getFriendlyErrorMessage(err)
      )
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit project' : 'Create a new project'}
      description={
        isEditing
          ? 'Update project details, timeline, and status.'
          : 'Organize tasks, milestones, team members, and files inside a project.'
      }
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            loading={isSubmitting}
            onClick={handleSubmit(onSubmit)}
          >
            {isEditing ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <input type="hidden" {...register('teamId')} />
        <Field label="Project name" htmlFor="pf-name" error={errors.name?.message} required>
          <Input
            id="pf-name"
            placeholder="e.g. Mobile App v2, Client Portal"
            error={Boolean(errors.name)}
            {...register('name')}
          />
        </Field>
        <Field label="Description" htmlFor="pf-desc" error={errors.description?.message}>
          <Textarea
            id="pf-desc"
            rows={3}
            placeholder="Goals, deliverables, and context..."
            error={Boolean(errors.description)}
            {...register('description')}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" htmlFor="pf-status" error={errors.status?.message}>
            <Select id="pf-status" {...register('status')}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" htmlFor="pf-start" error={errors.startDate?.message}>
            <Input id="pf-start" type="date" {...register('startDate')} />
          </Field>
          <Field label="Due date" htmlFor="pf-due" error={errors.dueDate?.message}>
            <Input id="pf-due" type="date" error={Boolean(errors.dueDate)} {...register('dueDate')} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
