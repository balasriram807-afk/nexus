import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  computeProjectHealth,
  describeActivityAction,
  formatDueDateLabel,
  formatFileSize,
  getInitials,
  getPasswordStrength,
  isTaskOverdue,
} from '../src/lib/utils.ts'
import {
  commentSchema,
  invitationSchema,
  loginSchema,
  projectSchema,
  registerSchema,
  taskSchema,
} from '../src/lib/validation.ts'

describe('Nexus utilities', () => {
  it('computes initials accurately', () => {
    assert.equal(getInitials('Aarav Mehta'), 'AM')
    assert.equal(getInitials('Nexus'), 'NE')
    assert.equal(getInitials('', 'dev@example.com'), 'DE')
  })

  it('formats file sizes cleanly', () => {
    assert.equal(formatFileSize(0), '0 B')
    assert.equal(formatFileSize(512), '512 B')
    assert.equal(formatFileSize(1536), '1.5 KB')
    assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB')
    assert.equal(formatFileSize(12 * 1024 * 1024), '12 MB')
  })

  it('scores password strength progressively', () => {
    assert.equal(getPasswordStrength('').score, 0)
    assert.equal(getPasswordStrength('abc').label, 'Weak')
    assert.equal(getPasswordStrength('NexusQa!2026').score, 5)
    assert.equal(getPasswordStrength('NexusQa!2026').label, 'Excellent')
  })

  it('detects overdue tasks accurately', () => {
    assert.equal(isTaskOverdue({ status: 'done', due_date: '2020-01-01' }), false)
    assert.equal(isTaskOverdue({ status: 'todo', due_date: null }), false)
    assert.equal(isTaskOverdue({ status: 'in_progress', due_date: '2020-01-01' }), true)
    assert.equal(isTaskOverdue({ status: 'todo', due_date: '2099-12-31' }), false)
  })

  it('computes transparent Nexus Pulse project health rules', () => {
    assert.equal(
      computeProjectHealth({ status: 'completed', due_date: '2020-01-01' }, []),
      'completed'
    )
    assert.equal(
      computeProjectHealth({ status: 'active', due_date: '2099-12-31' }, [
        { status: 'done', due_date: '2099-01-01' },
      ]),
      'completed'
    )
    assert.equal(
      computeProjectHealth({ status: 'active', due_date: '2020-01-01' }, [
        { status: 'todo', due_date: '2099-01-01' },
      ]),
      'delayed'
    )
    assert.equal(
      computeProjectHealth({ status: 'active', due_date: '2099-12-31' }, [
        { status: 'todo', due_date: '2020-01-01' },
        { status: 'todo', due_date: '2020-01-02' },
      ]),
      'delayed'
    )
    assert.equal(
      computeProjectHealth({ status: 'active', due_date: '2099-12-31' }, [
        { status: 'todo', due_date: '2020-01-01' },
      ]),
      'at_risk'
    )
    assert.equal(
      computeProjectHealth({ status: 'active', due_date: '2099-12-31' }, [
        { status: 'todo', due_date: '2099-06-01' },
      ]),
      'healthy'
    )
  })

  it('formats due date labels and activity descriptions', () => {
    assert.equal(formatDueDateLabel(null).label, 'No deadline')
    assert.equal(formatDueDateLabel('2020-01-01').isOverdue, true)
    assert.equal(
      describeActivityAction('task.status_changed', { title: 'Auth flow', status: 'in_progress' }),
      'moved "Auth flow" to in progress'
    )
  })
})

describe('Nexus Zod validation schemas', () => {
  it('validates login and registration rules', () => {
    assert.equal(loginSchema.safeParse({ email: 'bad', password: '' }).success, false)
    assert.equal(loginSchema.safeParse({ email: 'user@example.com', password: 'secret' }).success, true)

    assert.equal(
      registerSchema.safeParse({
        fullName: 'Aarav',
        email: 'aarav@example.com',
        password: 'Password1!',
        confirmPassword: 'Password2!',
        acceptTerms: true,
      }).success,
      false
    )
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Aarav',
        email: 'aarav@example.com',
        password: 'Password1!',
        confirmPassword: 'Password1!',
        acceptTerms: false,
      }).success,
      false
    )
    assert.equal(
      registerSchema.safeParse({
        fullName: 'Aarav',
        email: 'aarav@example.com',
        password: 'Password1!',
        confirmPassword: 'Password1!',
        acceptTerms: true,
      }).success,
      true
    )
  })

  it('enforces project date ordering and rejects owner invitations', () => {
    const teamId = '11111111-1111-4111-8111-111111111111'
    assert.equal(
      projectSchema.safeParse({
        name: 'Launch',
        teamId,
        status: 'active',
        startDate: '2026-12-10',
        dueDate: '2026-12-01',
      }).success,
      false
    )
    assert.equal(
      projectSchema.safeParse({
        name: 'Launch',
        teamId,
        status: 'active',
        startDate: '2026-12-01',
        dueDate: '2026-12-10',
      }).success,
      true
    )

    assert.equal(invitationSchema.safeParse({ email: 'a@b.com', role: 'owner' }).success, false)
    assert.equal(invitationSchema.safeParse({ email: 'a@b.com', role: 'admin' }).success, true)
    assert.equal(commentSchema.safeParse({ content: '   ' }).success, false)
    assert.equal(
      taskSchema.safeParse({
        title: 'Ship v1',
        projectId: teamId,
        status: 'todo',
        priority: 'high',
      }).success,
      true
    )
  })
})
