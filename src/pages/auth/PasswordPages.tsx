// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, MailCheck, CheckCircle2 } from 'lucide-react'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/FormFields'
import { SupabaseSetupBanner } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { authService } from '@/services/authService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordFormValues,
  type ResetPasswordFormValues,
} from '@/lib/validation'

export function ForgotPasswordPage() {
  const { isConfigured } = useAuth()
  const [sentEmail, setSentEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    try {
      await authService.requestPasswordReset(values.email)
      setSentEmail(values.email)
    } catch (err) {
      setError('root', { message: getFriendlyErrorMessage(err) })
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We’ll send a secure reset link to your email address."
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 text-violet-400 hover:text-violet-300">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      }
    >
      {sentEmail ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-400">
            <MailCheck className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-nx-text">Reset link sent</p>
          <p className="text-xs leading-relaxed text-nx-muted">
            If an account exists for <strong className="text-nx-text">{sentEmail}</strong>, a
            password reset link has been sent.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {!isConfigured && <SupabaseSetupBanner compact />}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {errors.root && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300" role="alert">
                {errors.root.message}
              </div>
            )}
            <Field label="Email address" htmlFor="fp-email" error={errors.email?.message} required>
              <Input
                id="fp-email"
                type="email"
                placeholder="you@company.com"
                autoComplete="email"
                error={Boolean(errors.email)}
                {...register('email')}
              />
            </Field>
            <Button type="submit" className="w-full" size="lg" loading={isSubmitting} disabled={!isConfigured}>
              Send reset link
            </Button>
          </form>
        </div>
      )}
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  })

  const onSubmit = async (values: ResetPasswordFormValues) => {
    try {
      await authService.updatePassword(values.password)
      setDone(true)
      toast.success('Password updated', 'You can now sign in with your new password.')
      window.setTimeout(() => navigate('/app', { replace: true }), 1400)
    } catch (err) {
      setError('root', { message: getFriendlyErrorMessage(err) })
    }
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password to protect your Nexus account."
    >
      {done ? (
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-nx-text">Password updated successfully</p>
          <p className="text-xs text-nx-muted">Redirecting to your workspace...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300" role="alert">
              {errors.root.message}
            </div>
          )}
          <Field label="New password" htmlFor="rp-pass" error={errors.password?.message} required>
            <Input
              id="rp-pass"
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              error={Boolean(errors.password)}
              {...register('password')}
            />
          </Field>
          <Field
            label="Confirm new password"
            htmlFor="rp-confirm"
            error={errors.confirmPassword?.message}
            required
          >
            <Input
              id="rp-confirm"
              type="password"
              placeholder="Repeat your new password"
              autoComplete="new-password"
              error={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            Update password
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
