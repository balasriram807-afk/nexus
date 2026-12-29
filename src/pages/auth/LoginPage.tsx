// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, ArrowRight, MailCheck } from 'lucide-react'
import { AuthLayout } from '@/layouts/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/FormFields'
import { SupabaseSetupBanner } from '@/components/ui/Feedback'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/contexts/ToastContext'
import { authService } from '@/services/authService'
import { getFriendlyErrorMessage } from '@/lib/supabase'
import { loginSchema, type LoginFormValues } from '@/lib/validation'

export function LoginPage() {
  const { isConfigured } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [resending, setResending] = useState(false)

  const from = (location.state as { from?: string } | null)?.from || '/app'

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: LoginFormValues) => {
    setUnverifiedEmail(null)
    try {
      await authService.signIn(values)
      toast.success('Welcome back', 'Signed in to your Nexus workspace.')
      navigate(from, { replace: true })
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, 'Unable to sign in. Please check your credentials.')
      if (msg.toLowerCase().includes('verify your email')) {
        setUnverifiedEmail(values.email)
      }
      setError('root', { message: msg })
    }
  }

  const handleResend = async () => {
    if (!unverifiedEmail) return
    setResending(true)
    try {
      await authService.resendVerification(unverifiedEmail)
      toast.success('Verification email sent', 'Check your inbox for the confirmation link.')
    } catch (err) {
      toast.error('Could not resend email', getFriendlyErrorMessage(err))
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in to Nexus"
      subtitle="Enter your credentials to access your connected workspaces."
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-violet-400 hover:text-violet-300">
            Create one
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {!isConfigured && <SupabaseSetupBanner compact />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-300"
              role="alert"
            >
              <p>{errors.root.message}</p>
              {unverifiedEmail && (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="mt-2 inline-flex items-center gap-1.5 font-semibold text-violet-300 hover:underline disabled:opacity-60"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  {resending ? 'Sending...' : 'Resend verification email'}
                </button>
              )}
            </div>
          )}

          <Field label="Email address" htmlFor="login-email" error={errors.email?.message} required>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              error={Boolean(errors.email)}
              {...register('email')}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" error={errors.password?.message} required>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pr-10"
                error={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-nx-muted transition-colors hover:text-nx-text"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="flex items-center justify-between text-xs">
            <span className="text-nx-muted">Session persists automatically</span>
            <Link
              to="/forgot-password"
              className="font-medium text-violet-400 hover:text-violet-300"
            >
              Forgot password?
            </Link>
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            loading={isSubmitting}
            disabled={!isConfigured}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Sign in
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
