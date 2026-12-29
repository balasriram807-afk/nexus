// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/FormFields'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { taskService } from '@/services/taskService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { taskSchema, type TaskFormValues } from '@/lib/validation'
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  type Project,
  type TaskStatus,
  type TaskWithRelations,
  type TeamMember,
} from '@/types/database'

interface TaskFormModalProps {
  open: boolean
  onClose: () => void
  teamId: string
  projects: Pick<Project, 'id' | 'name'>[]
  members: TeamMember[]
  defaultProjectId?: string
  defaultStatus?: TaskStatus
  defaultDueDate?: string
  task?: TaskWithRelations | null
  onSaved: (task: TaskWithRelations) => void
}

export function TaskFormModal({
  open,
  onClose,
  teamId,
  projects,
  members,
  defaultProjectId,
  defaultStatus = 'todo',
  defaultDueDate = '',
  task,
  onSaved,
}: TaskFormModalProps) {
  const { user } = useAuth()
  const toast = useToast()
  const isEditing = Boolean(task)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      projectId: defaultProjectId || projects[0]?.id || '',
      status: defaultStatus,
      priority: 'medium',
      assigneeId: '',
      dueDate: defaultDueDate,
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        title: task?.title ?? '',
        description: task?.description ?? '',
        projectId: task?.project_id ?? defaultProjectId ?? projects[0]?.id ?? '',
        status: task?.status ?? defaultStatus,
        priority: task?.priority ?? 'medium',
        assigneeId: task?.assignee_id ?? '',
        dueDate: (task?.due_date ?? defaultDueDate ?? '').slice(0, 10),
      })
    }
  }, [open, task, defaultProjectId, defaultStatus, defaultDueDate, projects, reset])

  const onSubmit = async (values: TaskFormValues) => {
    if (!user) return
    try {
      const saved = task
        ? await taskService.updateTask(task.id, teamId, values.projectId, user.id, {
            title: values.title.trim(),
            description: values.description?.trim() || null,
            status: values.status,
            priority: values.priority,
            assignee_id: values.assigneeId || null,
            due_date: values.dueDate || null,
          })
        : await taskService.createTask(user.id, teamId, {
            projectId: values.projectId,
            title: values.title,
            description: values.description,
            status: values.status,
            priority: values.priority,
            assigneeId: values.assigneeId || null,
            dueDate: values.dueDate || null,
          })
      toast.success(isEditing ? 'Task updated' : 'Task created', saved.title)
      onSaved(saved)
      onClose()
    } catch (err) {
      toast.error(
        isEditing ? 'Could not update task' : 'Could not create task',
        getFriendlyErrorMessage(err)
      )
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit task' : 'Create a new task'}
      description={isEditing ? 'Update task metadata, assignee, or deadline.' : 'Assign ownership and track progress in your Kanban board.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button size="sm" loading={isSubmitting} onClick={handleSubmit(onSubmit)}>
            {isEditing ? 'Save changes' : 'Create task'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Task title" htmlFor="tf-title" error={errors.title?.message} required>
          <Input
            id="tf-title"
            placeholder="e.g. Design onboarding flow, Fix auth redirect"
            error={Boolean(errors.title)}
            {...register('title')}
          />
        </Field>

        <Field label="Description" htmlFor="tf-desc" error={errors.description?.message}>
          <Textarea
            id="tf-desc"
            rows={3}
            placeholder="Add acceptance criteria, links, or notes..."
            error={Boolean(errors.description)}
            {...register('description')}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" htmlFor="tf-project" error={errors.projectId?.message} required>
            <Select id="tf-project" disabled={isEditing} {...register('projectId')}>
              {projects.length === 0 ? (
                <option value="">No projects available</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </Select>
          </Field>

          <Field label="Assignee" htmlFor="tf-assignee">
            <Select id="tf-assignee" {...register('assigneeId')}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user_id} value={m.user_id}>
                  {m.profile?.full_name || m.profile?.email || 'Member'}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" htmlFor="tf-status">
            <Select id="tf-status" {...register('status')}>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_META[s].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Priority" htmlFor="tf-priority">
            <Select id="tf-priority" {...register('priority')}>
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_META[p].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Due date" htmlFor="tf-due">
            <Input id="tf-due" type="date" {...register('dueDate')} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
