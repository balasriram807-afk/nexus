// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { z } from 'zod'
import { PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from '../types/database.ts'

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
export type LoginFormValues = z.infer<typeof loginSchema>

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name is too long'),
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the terms to create an account',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type RegisterFormValues = z.infer<typeof registerSchema>

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
})
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Display name must be at least 2 characters').max(100),
  jobTitle: z.string().trim().max(80).optional().or(z.literal('')),
  bio: z.string().trim().max(400, 'Bio must be 400 characters or fewer').optional().or(z.literal('')),
})
export type ProfileFormValues = z.infer<typeof profileSchema>

export const teamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Workspace name must be at least 2 characters')
    .max(120, 'Workspace name is too long'),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer').optional().or(z.literal('')),
})
export type TeamFormValues = z.infer<typeof teamSchema>

export const projectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(160, 'Project name is too long'),
    description: z.string().trim().max(1500, 'Description is too long').optional().or(z.literal('')),
    teamId: z.string().uuid('Please select a workspace'),
    status: z.enum(PROJECT_STATUSES),
    startDate: z.string().optional().or(z.literal('')),
    dueDate: z.string().optional().or(z.literal('')),
  })
  .refine(
    (data) => {
      if (data.startDate && data.dueDate) {
        return data.dueDate >= data.startDate
      }
      return true
    },
    {
      message: 'Due date cannot be earlier than start date',
      path: ['dueDate'],
    }
  )
export type ProjectFormValues = z.infer<typeof projectSchema>

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Task title must be at least 2 characters')
    .max(200, 'Task title is too long'),
  description: z.string().trim().max(4000, 'Description is too long').optional().or(z.literal('')),
  projectId: z.string().uuid('Please select a project'),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: z.string().optional().or(z.literal('')),
  dueDate: z.string().optional().or(z.literal('')),
})
export type TaskFormValues = z.infer<typeof taskSchema>

export const invitationSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  role: z.enum(['admin', 'member']),
})
export type InvitationFormValues = z.infer<typeof invitationSchema>

export const commentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(4000, 'Comment must be 4,000 characters or fewer'),
})
export type CommentFormValues = z.infer<typeof commentSchema>
