// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  /^https?:\/\/.+/.test(supabaseUrl)

export const SUPABASE_PROJECT_REF = 'dlbmrqocwzavbviifwdn'

export const appConfig = {
  appUrl: (
    (import.meta.env.VITE_APP_URL as string | undefined)?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  ).replace(/\/+$/, ''),
  githubUrl: (import.meta.env.VITE_GITHUB_URL as string | undefined)?.trim() || '',
  supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || '',
}

let clientInstance: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.'
    )
  }
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'nexus-auth-session',
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  }
  return clientInstance
}

/**
 * Converts Supabase/PostgreSQL errors into safe, user-friendly messages
 * without exposing raw SQL internals or secret metadata.
 */
export function getFriendlyErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback

  const message =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown }).message === 'string'
          ? String((error as { message: unknown }).message)
          : ''

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : ''

  const lower = message.toLowerCase()

  if (!isSupabaseConfigured || lower.includes('supabase is not configured')) {
    return 'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please verify your credentials and try again.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.'
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 8 characters long.'
  }
  if (lower.includes('rate limit') || code === 'over_email_send_rate_limit') {
    return 'Too many requests in a short time. Please wait a moment and try again.'
  }
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'You do not have permission to perform this action in this workspace.'
  }
  if (code === '23505' || lower.includes('duplicate key')) {
    return 'A record with these details already exists.'
  }
  if (code === '23503') {
    return 'The referenced project, task, or workspace could not be found.'
  }
  if (code === '42P01' || (lower.includes('relation') && lower.includes('does not exist'))) {
    return 'A required database table or migration is missing. Run the SQL migrations in supabase/migrations/.'
  }
  if (code === '42883' || (lower.includes('function') && lower.includes('does not exist'))) {
    return 'A required database function is missing. Apply supabase/migrations/002_rls_security_and_helpers.sql.'
  }
  if (lower.includes('bucket not found')) {
    return 'Storage bucket not found. Run supabase/migrations/003_nexus_extensions.sql to create storage buckets.'
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Network error: unable to reach the server. Check your connection and Supabase URL.'
  }
  if (lower.includes('jwt expired') || lower.includes('invalid jwt')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (
    message &&
    message.length < 180 &&
    !lower.includes('postgres') &&
    !lower.includes('sql') &&
    !lower.includes('constraint') &&
    !lower.includes('stack')
  ) {
    return message
  }

  return fallback
}
