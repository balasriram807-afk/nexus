// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  Edit3,
  MessageSquare,
  Send,
  Trash2,
  User,
  FolderKanban,
  Clock,
  Check,
  X,
} from 'lucide-react'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Avatar, TaskPriorityBadge, TaskStatusBadge } from '@/components/ui/Display'
import { Select, Textarea } from '@/components/ui/FormFields'
import { Skeleton } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useToast } from '@/contexts/ToastContext'
import { taskService } from '@/services/taskService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { formatRelativeDate, formatShortDate } from '@/lib/utils'
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_STATUS_META,
  type TaskPriority,
  type TaskStatus,
  type TaskWithRelations,
  type TeamMember,
} from '@/types/database'

interface TaskDetailModalProps {
  task: TaskWithRelations | null
  open: boolean
  onClose: () => void
  teamId: string
  members: TeamMember[]
  onUpdated: () => void
  onEdit: (task: TaskWithRelations) => void
  onDeleted: () => void
}

export function TaskDetailModal({
  task,
  open,
  onClose,
  teamId,
  members,
  onUpdated,
  onEdit,
  onDeleted,
}: TaskDetailModalProps) {
  const { user } = useAuth()
  const { isAdminOrOwner } = useWorkspace()
  const toast = useToast()
  const queryClient = useQueryClient()

  const [newComment, setNewComment] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [updatingField, setUpdatingField] = useState(false)

  const commentsQuery = useQuery({
    queryKey: ['task-comments', task?.id],
    queryFn: () => taskService.listComments(task!.id),
    enabled: Boolean(open && task?.id),
  })

  if (!task) return null

  const canDeleteTask = isAdminOrOwner || task.created_by === user?.id

  const handleQuickUpdate = async (
    updates: Partial<{ status: TaskStatus; priority: TaskPriority; assignee_id: string | null }>
  ) => {
    if (!user) return
    setUpdatingField(true)
    try {
      await taskService.updateTask(task.id, teamId, task.project_id, user.id, updates, {
        title: task.title,
      })
      onUpdated()
      toast.success('Task updated')
    } catch (err) {
      toast.error('Update failed', getFriendlyErrorMessage(err))
    } finally {
      setUpdatingField(false)
    }
  }

  const handleAddComment = async () => {
    if (!user || !newComment.trim()) return
    setSubmittingComment(true)
    try {
      await taskService.addComment({
        taskId: task.id,
        taskTitle: task.title,
        projectId: task.project_id,
        teamId,
        authorId: user.id,
        content: newComment,
      })
      setNewComment('')
      await queryClient.invalidateQueries({ queryKey: ['task-comments', task.id] })
      onUpdated()
      toast.success('Comment posted')
    } catch (err) {
      toast.error('Could not post comment', getFriendlyErrorMessage(err))
    } finally {
      setSubmittingComment(false)
    }
  }

  const handleSaveCommentEdit = async (commentId: string) => {
    if (!editingContent.trim()) return
    try {
      await taskService.updateComment(commentId, editingContent)
      setEditingCommentId(null)
      setEditingContent('')
      await queryClient.invalidateQueries({ queryKey: ['task-comments', task.id] })
      toast.success('Comment updated')
    } catch (err) {
      toast.error('Could not edit comment', getFriendlyErrorMessage(err))
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      await taskService.deleteComment(commentId)
      await queryClient.invalidateQueries({ queryKey: ['task-comments', task.id] })
      toast.success('Comment deleted')
    } catch (err) {
      toast.error('Could not delete comment', getFriendlyErrorMessage(err))
    }
  }

  const handleDeleteTask = async () => {
    if (!user) return
    setDeleting(true)
    try {
      await taskService.deleteTask(task.id, teamId, task.project_id, user.id, task.title)
      setConfirmDelete(false)
      onDeleted()
      onClose()
      toast.success('Task deleted')
    } catch (err) {
      toast.error('Could not delete task', getFriendlyErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const comments = commentsQuery.data ?? []

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="xl"
        title={task.title}
        description={task.project?.name ? `Project · ${task.project.name}` : undefined}
        footer={
          <div className="flex w-full items-center justify-between">
            <div>
              {canDeleteTask && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                onClick={() => onEdit(task)}
              >
                Edit task
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
          {/* Left: Description & Comments */}
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wider text-nx-muted uppercase">
                Description
              </h3>
              <div className="rounded-xl border border-nx-border bg-nx-bg-secondary/70 p-4 text-sm leading-relaxed whitespace-pre-wrap text-nx-text/90">
                {task.description || 'No description provided yet. Click “Edit task” to add details.'}
              </div>
            </div>

            {/* Comments */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-violet-400" />
                <h3 className="text-xs font-semibold tracking-wider text-nx-muted uppercase">
                  Comments ({comments.length})
                </h3>
              </div>

              {commentsQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              ) : comments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-nx-border px-4 py-6 text-center text-xs text-nx-muted">
                  No comments yet. Start the discussion below.
                </p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((comment) => {
                    const isAuthor = comment.author_id === user?.id
                    const canRemove = isAuthor || isAdminOrOwner
                    const isEditing = editingCommentId === comment.id
                    return (
                      <li
                        key={comment.id}
                        className="rounded-xl border border-nx-border bg-nx-bg-secondary/60 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={comment.author?.avatar_url}
                              name={comment.author?.full_name}
                              email={comment.author?.email}
                              id={comment.author_id}
                              size="sm"
                            />
                            <div>
                              <p className="text-xs font-semibold text-nx-text">
                                {comment.author?.full_name || 'Member'}
                              </p>
                              <p className="text-[10px] text-nx-muted">
                                {formatRelativeDate(comment.created_at)}
                                {comment.updated_at !== comment.created_at && ' · edited'}
                              </p>
                            </div>
                          </div>
                          {!isEditing && (isAuthor || canRemove) && (
                            <div className="flex items-center gap-1">
                              {isAuthor && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(comment.id)
                                    setEditingContent(comment.content)
                                  }}
                                  className="rounded-lg p-1 text-nx-muted hover:bg-nx-elevated hover:text-nx-text"
                                  aria-label="Edit comment"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canRemove && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(comment.id)}
                                  className="rounded-lg p-1 text-nx-muted hover:bg-rose-500/10 hover:text-rose-400"
                                  aria-label="Delete comment"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="mt-3 space-y-2">
                            <Textarea
                              value={editingContent}
                              onChange={(e) => setEditingContent(e.target.value)}
                              rows={2}
                            />
                            <div className="flex justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                leftIcon={<X className="h-3.5 w-3.5" />}
                                onClick={() => setEditingCommentId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                leftIcon={<Check className="h-3.5 w-3.5" />}
                                onClick={() => handleSaveCommentEdit(comment.id)}
                              >
                                Save
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-2.5 text-sm leading-relaxed whitespace-pre-wrap text-nx-text/90">
                            {comment.content}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}

              {/* Add Comment */}
              <div className="space-y-2">
                <Textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Write a comment or status update..."
                  rows={2}
                  aria-label="Add a comment"
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    loading={submittingComment}
                    disabled={!newComment.trim()}
                    leftIcon={<Send className="h-3.5 w-3.5" />}
                    onClick={handleAddComment}
                  >
                    Post comment
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Metadata Panel */}
          <aside className="space-y-4 rounded-xl border border-nx-border bg-nx-bg-secondary/60 p-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-nx-muted">Status</label>
              <Select
                value={task.status}
                disabled={updatingField}
                onChange={(e) => handleQuickUpdate({ status: e.target.value as TaskStatus })}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-nx-muted">Priority</label>
              <Select
                value={task.priority}
                disabled={updatingField}
                onChange={(e) => handleQuickUpdate({ priority: e.target.value as TaskPriority })}
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_META[p].label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-nx-muted">Assignee</label>
              <Select
                value={task.assignee_id ?? ''}
                disabled={updatingField}
                onChange={(e) => handleQuickUpdate({ assignee_id: e.target.value || null })}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.profile?.full_name || m.profile?.email || 'Member'}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2.5 border-t border-nx-border pt-3 text-nx-muted">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{task.project?.name || 'Project'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span>Due: {formatShortDate(task.due_date)}</span>
              </div>
              <div className="flex items-center gap-2">
                <User className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">By: {task.creator?.full_name || 'Member'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Created {formatShortDate(task.created_at)}</span>
              </div>
            </div>
          </aside>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDeleteTask}
        loading={deleting}
        title="Delete this task?"
        description={`"${task.title}" and its comments will be permanently removed from the project.`}
        confirmLabel="Delete task"
      />
    </>
  )
}
