// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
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
import { getPasswordStrength } from '@/lib/utils'
import { registerSchema, type RegisterFormValues } from '@/lib/validation'

export function RegisterPage() {
  const { isConfigured } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  })

  const passwordValue = useWatch({ control, name: 'password' }) ?? ''
  const strength = getPasswordStrength(passwordValue)

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const result = await authService.signUp({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      })

      if (result.session) {
        toast.success('Account created', 'Let’s set up your first Nexus workspace.')
        navigate('/onboarding', { replace: true })
      } else {
        setVerificationEmail(values.email)
        toast.info('Verify your email', 'Check your inbox to activate your account.')
      }
    } catch (err) {
      setError('root', {
        message: getFriendlyErrorMessage(err, 'Unable to create your account. Please try again.'),
      })
    }
  }

  if (verificationEmail) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle="We’ve sent a confirmation link to activate your account."
      >
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-400">
            <MailCheck className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-nx-text">{verificationEmail}</p>
            <p className="text-xs leading-relaxed text-nx-muted">
              Click the verification link in your email to finish creating your account and begin
              onboarding.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Link to="/login">
              <Button className="w-full" variant="primary">
                Go to sign in
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setVerificationEmail(null)}
              className="text-xs text-nx-muted hover:text-nx-text"
            >
              Use a different email address
            </button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start organizing projects and collaborating with your team in minutes."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-violet-400 hover:text-violet-300">
            Sign in
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {!isConfigured && <SupabaseSetupBanner compact />}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errors.root && (
            <div
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
              role="alert"
            >
              {errors.root.message}
            </div>
          )}

          <Field label="Full name" htmlFor="reg-name" error={errors.fullName?.message} required>
            <Input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder="Aarav Mehta"
              error={Boolean(errors.fullName)}
              {...register('fullName')}
            />
          </Field>

          <Field label="Email address" htmlFor="reg-email" error={errors.email?.message} required>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              error={Boolean(errors.email)}
              {...register('email')}
            />
          </Field>

          <Field label="Password" htmlFor="reg-password" error={errors.password?.message} required>
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                className="pr-10"
                error={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-nx-muted hover:text-nx-text"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {passwordValue && (
              <div className="mt-2 space-y-1.5">
                <div className="flex gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <span
                      key={bar}
                      className="h-1 flex-1 rounded-full bg-nx-elevated transition-colors duration-200"
                      style={{
                        backgroundColor: bar <= strength.score ? strength.color : undefined,
                      }}
                    />
                  ))}
                </div>
                <p className="text-[11px] font-medium" style={{ color: strength.color }}>
                  Password strength: {strength.label}
                </p>
              </div>
            )}
          </Field>

          <Field
            label="Confirm password"
            htmlFor="reg-confirm"
            error={errors.confirmPassword?.message}
            required
          >
            <div className="relative">
              <Input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Repeat your password"
                className="pr-10"
                error={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-nx-muted hover:text-nx-text"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>

          <div className="space-y-1">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-nx-muted">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-nx-border bg-nx-bg-secondary accent-violet-500"
                {...register('acceptTerms')}
              />
              <span>
                I agree to the Nexus{' '}
                <Link to="/terms" className="text-violet-400 hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-violet-400 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms && (
              <p className="text-xs text-rose-400" role="alert">
                {errors.acceptTerms.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            loading={isSubmitting}
            disabled={!isConfigured}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Create account
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
