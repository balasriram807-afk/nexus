// Supabase Edge Function: send-invitation
// Sends an existing, authorized Nexus team invitation via Resend.
// Deploy: supabase functions deploy send-invitation --project-ref dlbmrqocwzavbviifwdn
// Secrets: RESEND_API_KEY and INVITE_FROM_EMAIL

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
const htmlEscapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => htmlEscapes[char] ?? char)

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ sent: false, error: 'Method not allowed' }, 405)

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ sent: false, error: 'Unauthorized' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    if (!supabaseUrl || !anonKey) return json({ sent: false, error: 'Supabase function configuration missing' }, 500)

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: authData, error: authError } = await userClient.auth.getUser()
    if (authError || !authData.user) return json({ sent: false, error: 'Invalid session' }, 401)

    let body: { email?: unknown; teamName?: unknown; role?: unknown; inviteUrl?: unknown }
    try { body = await req.json() } catch { return json({ sent: false, error: 'Invalid JSON body' }, 400) }
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const inviteUrlText = typeof body.inviteUrl === 'string' ? body.inviteUrl : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return json({ sent: false, error: 'Invalid email address' }, 400)
    }
    if (!inviteUrlText || inviteUrlText.length > 2048) return json({ sent: false, error: 'Invalid invitation URL' }, 400)

    // Only accept an invite URL for this app's own /invite/<raw-token> route.
    const appUrlText = Deno.env.get('APP_URL')
    if (!appUrlText) return json({ sent: false, error: 'APP_URL function secret is required' }, 500)
    const appUrl = new URL(appUrlText)
    const inviteUrl = new URL(inviteUrlText)
    if (inviteUrl.origin !== appUrl.origin || inviteUrl.username || inviteUrl.password || inviteUrl.search || inviteUrl.hash) {
      return json({ sent: false, error: 'Invitation URL is not an approved app URL' }, 400)
    }
    const tokenMatch = inviteUrl.pathname.match(/^\/invite\/([a-f0-9]{32,128})\/?$/i)
    if (!tokenMatch) return json({ sent: false, error: 'Invitation URL has an invalid format' }, 400)
    const rawToken = tokenMatch[1]

    // Validate the invitation against the database rather than trusting caller-supplied
    // team name, role, or invite link. The preview RPC is intentionally public-safe.
    const { data: preview, error: previewError } = await userClient.rpc('get_invitation_preview', { raw_token: rawToken })
    if (previewError || !preview || preview.status !== 'pending' || new Date(preview.expires_at).getTime() <= Date.now()) {
      return json({ sent: false, error: 'Invitation is invalid, expired, or no longer pending' }, 400)
    }
    if (String(preview.email).toLowerCase() !== email) {
      return json({ sent: false, error: 'Email does not match the invitation record' }, 403)
    }

    const { data: membership, error: membershipError } = await userClient
      .from('team_members').select('role').eq('team_id', preview.team_id).eq('user_id', authData.user.id).maybeSingle()
    if (membershipError || !membership || !['owner', 'admin'].includes(membership.role)) {
      return json({ sent: false, error: 'Only team owners and admins can send invitations' }, 403)
    }

    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    const fromEmail = Deno.env.get('INVITE_FROM_EMAIL')
    if (!resendApiKey || !fromEmail) {
      return json({
        sent: false,
        reason: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        message: 'Invitation exists in the database. Share its link manually, or configure RESEND_API_KEY and INVITE_FROM_EMAIL.',
      })
    }

    const safeTeam = escapeHtml(String(preview.team_name ?? 'Nexus workspace'))
    const safeRole = escapeHtml(String(preview.role ?? 'member'))
    const safeUrl = escapeHtml(inviteUrl.href)
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: `You're invited to join ${String(preview.team_name ?? 'a workspace')} on Nexus`,
        html: `<div style="font-family:Inter,system-ui,sans-serif;background:#0B0D14;color:#F8FAFC;padding:32px;border-radius:12px"><h2 style="color:#A78BFA">Nexus</h2><p>You have been invited to join <strong>${safeTeam}</strong> as a <strong>${safeRole}</strong>.</p><a href="${safeUrl}" style="display:inline-block;background:#8B5CF6;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">Accept Invitation</a><p style="font-size:12px;color:#A1A1AA">If you did not expect this invitation, you can safely ignore this email.</p></div>`,
      }),
    })
    if (!response.ok) return json({ sent: false, error: 'Email provider rejected the request' }, 502)
    return json({ sent: true })
  } catch {
    // Avoid exposing internal details or provider secrets to callers.
    return json({ sent: false, error: 'Unexpected server error' }, 500)
  }
})
