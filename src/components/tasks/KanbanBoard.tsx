// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { motion } from 'motion/react'
import { Calendar, GripVertical, Plus } from 'lucide-react'
import { Avatar, TaskPriorityBadge } from '@/components/ui/Display'
import { cn, formatDueDateLabel } from '@/lib/utils'
import {
  TASK_STATUSES,
  TASK_STATUS_META,
  type TaskStatus,
  type TaskWithRelations,
} from '@/types/database'

interface KanbanBoardProps {
  tasks: TaskWithRelations[]
  onMoveTask: (task: TaskWithRelations, newStatus: TaskStatus) => void
  onSelectTask: (task: TaskWithRelations) => void
  onCreateInColumn: (status: TaskStatus) => void
}

export function KanbanBoard({
  tasks,
  onMoveTask,
  onSelectTask,
  onCreateInColumn,
}: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<TaskWithRelations | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor)
  )

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id)
    setActiveTask(task ?? null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTask(null)
    if (!over) return

    const task = tasks.find((t) => t.id === active.id)
    const targetStatus = over.id as TaskStatus
    if (!task || !TASK_STATUSES.includes(targetStatus)) return
    if (task.status === targetStatus) return

    onMoveTask(task, targetStatus)
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-2 xl:grid-cols-4">
        {TASK_STATUSES.map((status) => {
          const columnTasks = tasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.position - b.position)
          return (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columnTasks}
              onSelectTask={onSelectTask}
              onMoveTask={onMoveTask}
              onCreateInColumn={() => onCreateInColumn(status)}
            />
          )
        })}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="rotate-2 scale-[1.03] opacity-95 shadow-2xl">
            <KanbanCardBody task={activeTask} isOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

function KanbanColumn({
  status,
  tasks,
  onSelectTask,
  onMoveTask,
  onCreateInColumn,
}: {
  status: TaskStatus
  tasks: TaskWithRelations[]
  onSelectTask: (task: TaskWithRelations) => void
  onMoveTask: (task: TaskWithRelations, newStatus: TaskStatus) => void
  onCreateInColumn: () => void
}) {
  const meta = TASK_STATUS_META[status]
  const { setNodeRef, isOver } = useDroppable({ id: status })

  return (
    <section
      ref={setNodeRef}
      aria-label={`${meta.label} column`}
      className={cn(
        'flex min-h-[380px] min-w-[260px] flex-col rounded-2xl border bg-nx-bg-secondary/70 p-3 transition-all duration-200',
        isOver
          ? 'border-violet-500/70 bg-violet-500/8 shadow-[0_0_24px_rgba(139,92,246,0.18)]'
          : 'border-nx-border'
      )}
    >
      <div className={cn('mb-3 flex items-center justify-between rounded-xl bg-gradient-to-r px-2.5 py-2', meta.columnTint)}>
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: meta.dotColor }}
            aria-hidden="true"
          />
          <h3 className="font-display text-sm font-semibold text-nx-text">{meta.label}</h3>
          <span className="rounded-full bg-nx-elevated px-2 py-0.5 text-[11px] font-semibold text-nx-muted tabular-nums">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onCreateInColumn}
          className="rounded-lg p-1 text-nx-muted transition-colors hover:bg-nx-card hover:text-violet-400"
          aria-label={`Add task to ${meta.label}`}
          title={`Add task to ${meta.label}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2.5">
        {tasks.map((task) => (
          <DraggableKanbanCard
            key={task.id}
            task={task}
            onSelect={() => onSelectTask(task)}
            onMoveStatus={(newStatus) => onMoveTask(task, newStatus)}
          />
        ))}

        {tasks.length === 0 && (
          <button
            type="button"
            onClick={onCreateInColumn}
            className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-nx-border/80 px-3 py-8 text-center text-xs text-nx-muted transition-colors hover:border-violet-500/40 hover:text-violet-400"
          >
            <Plus className="mb-1 h-4 w-4" />
            Drop task here or add one
          </button>
        )}
      </div>
    </section>
  )
}

function DraggableKanbanCard({
  task,
  onSelect,
  onMoveStatus,
}: {
  task: TaskWithRelations
  onSelect: () => void
  onMoveStatus: (newStatus: TaskStatus) => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  })
  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      layoutId={`task-${task.id}`}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(isDragging && 'opacity-30')}
    >
      <KanbanCardBody
        task={task}
        dragHandleProps={{ ...attributes, ...listeners }}
        onClick={onSelect}
        onMoveStatus={onMoveStatus}
      />
    </motion.div>
  )
}

function KanbanCardBody({
  task,
  dragHandleProps,
  onClick,
  onMoveStatus,
  isOverlay = false,
}: {
  task: TaskWithRelations
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>
  onClick?: () => void
  onMoveStatus?: (newStatus: TaskStatus) => void
  isOverlay?: boolean
}) {
  const due = formatDueDateLabel(task.due_date)
  return (
    <div
      className={cn(
        'group rounded-xl border border-nx-border bg-nx-card p-3.5 transition-colors hover:border-violet-500/40',
        isOverlay && 'border-violet-500/60 bg-nx-elevated'
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...dragHandleProps}
          className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-nx-muted/60 opacity-60 transition-opacity hover:text-nx-text active:cursor-grabbing group-hover:opacity-100"
          aria-label={`Drag ${task.title}`}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClick}
          className="min-w-0 flex-1 text-left"
        >
          <p className="text-sm leading-snug font-medium text-nx-text transition-colors group-hover:text-violet-300">
            {task.title}
          </p>
          {task.description && (
            <p className="mt-1 line-clamp-2 text-xs text-nx-muted">{task.description}</p>
          )}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-6">
        <TaskPriorityBadge priority={task.priority} />
        <div className="flex items-center gap-2">
          {task.due_date && (
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[11px]',
                task.status === 'done'
                  ? 'text-nx-muted'
                  : due.isOverdue
                    ? 'font-semibold text-rose-400'
                    : due.isDueSoon
                      ? 'font-semibold text-amber-400'
                      : 'text-nx-muted'
              )}
            >
              <Calendar className="h-3 w-3" />
              {due.label}
            </span>
          )}
          {task.assignee && (
            <Avatar
              src={task.assignee.avatar_url}
              name={task.assignee.full_name}
              email={task.assignee.email}
              id={task.assignee.id}
              size="xs"
            />
          )}
        </div>
      </div>

      {onMoveStatus && !isOverlay && (
        <div className="mt-2.5 flex items-center justify-end border-t border-nx-border/60 pt-2 pl-6">
          <label className="sr-only" htmlFor={`move-${task.id}`}>
            Move {task.title} to column
          </label>
          <select
            id={`move-${task.id}`}
            value={task.status}
            onChange={(e) => {
              const next = e.target.value as TaskStatus
              if (next !== task.status) onMoveStatus(next)
            }}
            className="h-6 rounded-md border border-nx-border bg-nx-bg-secondary px-1.5 text-[10px] font-medium text-nx-muted transition-colors hover:border-violet-500/40 hover:text-nx-text focus:border-violet-500 focus:outline-none"
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  )
}
