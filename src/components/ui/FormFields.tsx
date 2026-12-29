// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface FieldWrapperProps {
  label?: string
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: FieldWrapperProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium tracking-wide text-nx-text/90"
        >
          {label}
          {required && <span className="ml-0.5 text-rose-400">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-nx-muted">{hint}</p>
      ) : null}
    </div>
  )
}

const controlBase =
  'w-full rounded-xl border border-nx-border bg-nx-bg-secondary px-3.5 text-sm text-nx-text placeholder:text-nx-muted/70 transition-colors focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:cursor-not-allowed disabled:opacity-60'

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { error?: boolean }
>(({ className, error, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      controlBase,
      'h-10',
      error && 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/20',
      className
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }
>(({ className, error, rows = 3, ...props }, ref) => (
  <textarea
    ref={ref}
    rows={rows}
    className={cn(
      controlBase,
      'py-2.5 leading-relaxed resize-y',
      error && 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/20',
      className
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }
>(({ className, error, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      controlBase,
      'h-10 cursor-pointer pr-8',
      error && 'border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/20',
      className
    )}
    {...props}
  >
    {children}
  </select>
))
Select.displayName = 'Select'
