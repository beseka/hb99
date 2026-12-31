import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'
import { corsHeaders, jsonResponse } from '../_shared/cors.ts'

async function listAllUserFiles(
  adminClient: ReturnType<typeof createClient>,
  prefix: string,
): Promise<string[]> {
  const paths: string[] = []
  const queue = [prefix]
  while (queue.length > 0) {
    const dir = queue.shift()!
    for (let offset = 0; ; offset += 100) {
      const { data: items, error } = await adminClient.storage
        .from('avatars')
        .list(dir, { limit: 100, offset })
      if (error || !items || items.length === 0) break
      for (const item of items) {
        const full = `${dir}/${item.name}`
        // Folders in Supabase Storage have id === null
        if (item.id === null) queue.push(full)
        else paths.push(full)
      }
      if (items.length < 100) break
    }
  }
  return paths
}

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

  // Recursively clean up all of the user's avatar files from Storage before deleting the user
  const paths = await listAllUserFiles(adminClient, user.id)
  if (paths.length > 0) {
    for (let i = 0; i < paths.length; i += 100) {
      const { error: removeError } = await adminClient.storage
        .from('avatars')
        .remove(paths.slice(i, i + 100))
      if (removeError) {
        return jsonResponse({ error: 'storage_cleanup_failed', detail: removeError.message }, 500)
      }
    }
  }

  // Delete auth user -> cascades profiles, user_plans, boards, branches, actions, logs, reminders
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id)
  if (deleteError) {
    // Handle concurrent duplicate delete-account requests idempotently instead of returning 500
    const status = (deleteError as { status?: number }).status
    if (status === 404 || /user not found/i.test(deleteError.message)) {
      return jsonResponse({ deleted: true })
    }
    return jsonResponse({ error: 'delete_failed', detail: deleteError.message }, 500)
  }

  return jsonResponse({ deleted: true })
})
