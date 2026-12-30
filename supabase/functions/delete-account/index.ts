import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'server_misconfigured' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'missing_authorization' }, 401)
  }

  // Verify the caller's session JWT using the anon client
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser()

  if (userError || !user) {
    return jsonResponse({ error: 'invalid_session' }, 401)
  }

  const body = (await req.json().catch(() => ({}))) as {
    password?: string
    reauth_token?: string
  }

  const hasPasswordIdentity = (user.identities ?? []).some((i) => i.provider === 'email')

  // Re-authentication check:
  // - Email/password accounts must verify their current password.
  // - OAuth-only accounts (e.g. Google) must verify a fresh email OTP for this user.
  if (hasPasswordIdentity) {
    if (!body.password || !user.email) {
      return jsonResponse({ error: 'password_required' }, 400)
    }
    const verifyClient = createClient(supabaseUrl, anonKey)
    const { data, error: signInError } = await verifyClient.auth.signInWithPassword({
      email: user.email,
      password: body.password,
    })
    if (signInError || data.user?.id !== user.id) {
      return jsonResponse({ error: 'invalid_password' }, 403)
    }
  } else {
    if (!user.email || typeof body.reauth_token !== 'string' || !/^\d{6}$/.test(body.reauth_token)) {
      return jsonResponse({ error: 'reauth_code_required' }, 400)
    }
    const verifyClient = createClient(supabaseUrl, anonKey)
    const { data, error: otpError } = await verifyClient.auth.verifyOtp({
      email: user.email,
      token: body.reauth_token,
      type: 'email',
    })
    if (otpError || data.user?.id !== user.id) {
      return jsonResponse({ error: 'invalid_reauth_code' }, 403)
    }
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Clean up user's avatar files from Storage before deleting the user
  const { data: avatarFiles } = await adminClient.storage.from('avatars').list(user.id)
  if (avatarFiles && avatarFiles.length > 0) {
    const paths = avatarFiles.map((f) => `${user.id}/${f.name}`)
    await adminClient.storage.from('avatars').remove(paths)
  }

  // Delete auth user -> cascades profiles, user_plans, boards, branches, actions, logs, reminders
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id)
  if (deleteError) {
    return jsonResponse({ error: 'delete_failed', detail: deleteError.message }, 500)
  }

  return jsonResponse({ deleted: true })
})
