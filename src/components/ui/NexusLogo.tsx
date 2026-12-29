// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { cn } from '@/lib/utils'

interface NexusLogoProps {
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  className?: string
}

const SIZE_MAP = {
  sm: { box: 'h-7 w-7 rounded-lg', text: 'text-base' },
  md: { box: 'h-9 w-9 rounded-xl', text: 'text-lg' },
  lg: { box: 'h-11 w-11 rounded-2xl', text: 'text-2xl' },
}

export function NexusLogo({ size = 'md', showWordmark = true, className }: NexusLogoProps) {
  const s = SIZE_MAP[size]
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'relative inline-flex shrink-0 items-center justify-center border border-violet-500/30 bg-[#0B0D14] shadow-[0_0_20px_rgba(139,92,246,0.22)]',
          s.box
        )}
      >
        <svg viewBox="0 0 64 64" fill="none" className="h-[78%] w-[78%]" aria-hidden="true">
          <defs>
            <linearGradient id="nx-logo-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#A78BFA" />
              <stop offset="100%" stopColor="#C084FC" />
            </linearGradient>
          </defs>
          <path
            d="M16 48V16L48 48V16"
            stroke="url(#nx-logo-grad)"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4" fill="#F8FAFC" />
          <circle cx="48" cy="48" r="4" fill="#F8FAFC" />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={cn(
            'font-display font-bold tracking-tight text-nx-text',
            s.text
          )}
        >
          Nexus
        </span>
      )}
    </span>
  )
}
