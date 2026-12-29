// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { appConfig, getSupabaseClient } from '@/lib/supabase'
import type { Profile, UserPreferences } from '@/types/database'

export const authService = {
  async signUp(input: { fullName: string; email: string; password: string }) {
    const supabase = getSupabaseClient()
    const redirectTo = `${appConfig.appUrl}/onboarding`
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo: redirectTo,
        data: { full_name: input.fullName.trim() },
      },
    })
    if (error) throw error
    return data
  },

  async signIn(input: { email: string; password: string }) {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    })
    if (error) throw error
    return data
  },

  async signOut() {
    const supabase = getSupabaseClient()
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  async requestPasswordReset(email: string) {
    const supabase = getSupabaseClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${appConfig.appUrl}/reset-password`,
    })
    if (error) throw error
  },

  async updatePassword(password: string) {
    const supabase = getSupabaseClient()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  },

  async resendVerification(email: string) {
    const supabase = getSupabaseClient()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${appConfig.appUrl}/onboarding` },
    })
    if (error) throw error
  },

  async getProfile(userId: string): Promise<Profile | null> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    return data as Profile | null
  },

  async updateProfile(
    userId: string,
    updates: Partial<
      Pick<
        Profile,
        'full_name' | 'avatar_url' | 'bio' | 'job_title' | 'onboarding_completed' | 'onboarding_step'
      >
    >
  ): Promise<Profile> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select('*')
      .single()
    if (error) throw error
    return data as Profile
  },

  async ensureProfile(user: {
    id: string
    email?: string | null
    user_metadata?: Record<string, unknown>
  }): Promise<Profile> {
    const existing = await this.getProfile(user.id)
    if (existing) return existing

    const supabase = getSupabaseClient()
    const fullName =
      typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : (user.email ?? 'User').split('@')[0]

    const { data, error } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email ?? null,
        full_name: fullName,
        avatar_url:
          typeof user.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null,
      })
      .select('*')
      .single()
    if (error) throw error
    return data as Profile
  },

  async uploadAvatar(userId: string, file: File): Promise<string> {
    const supabase = getSupabaseClient()
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
    const allowed = ['png', 'jpg', 'jpeg', 'webp', 'gif']
    if (!allowed.includes(ext)) {
      throw new Error('Please upload a PNG, JPG, WebP, or GIF image.')
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Avatar image must be 5 MB or smaller.')
    }
    const path = `${userId}/avatar-${Date.now()}.${ext}`
    const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, {
      upsert: true,
      cacheControl: '3600',
      contentType: file.type,
    })
    if (uploadError) throw uploadError

    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    await this.updateProfile(userId, { avatar_url: data.publicUrl })
    return data.publicUrl
  },

  async getPreferences(userId: string): Promise<UserPreferences | null> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) {
      // Gracefully tolerate missing optional migration table
      if (error.code === '42P01') return null
      throw error
    }
    return data as UserPreferences | null
  },

  async upsertPreferences(
    userId: string,
    updates: Partial<Omit<UserPreferences, 'user_id' | 'updated_at'>>
  ): Promise<UserPreferences> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('user_preferences')
      .upsert({ user_id: userId, ...updates, updated_at: new Date().toISOString() })
      .select('*')
      .single()
    if (error) throw error
    return data as UserPreferences
  },
}
