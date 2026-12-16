import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authHeader = req.headers.get('Authorization') || ''
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Missing authorization' }, 401)

  const url = Deno.env.get('SUPABASE_URL') || Deno.env.get('URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return json({ error: 'Function secrets missing' }, 500)

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } })
  const { data: callerData, error: callerError } = await callerClient.auth.getUser()
  if (callerError || !callerData.user) return json({ error: 'Invalid session' }, 401)

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from('profiles')
    .select('role, deleted_at')
    .eq('id', callerData.user.id)
    .maybeSingle()
  if (callerProfileError || callerProfile?.role !== 'admin' || callerProfile.deleted_at) return json({ error: 'Active admin access required' }, 403)

  let body: { user_id?: unknown }
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON body' }, 400) }

  const userId = typeof body.user_id === 'string' ? body.user_id : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) return json({ error: 'Valid user ID required' }, 400)
  if (userId === callerData.user.id) return json({ error: 'You cannot remove your own account' }, 400)

  const { data: target, error: targetError } = await adminClient
    .from('profiles')
    .select('id, role, deleted_at')
    .eq('id', userId)
    .maybeSingle()
  if (targetError) return json({ error: 'Could not load the staff profile' }, 500)
  if (!target || target.deleted_at) return json({ error: 'Staff account not found or already removed' }, 404)

  if (target.role === 'admin') {
    const { data: activeAdmins, error: adminsError } = await adminClient
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .is('deleted_at', null)
    if (adminsError) return json({ error: 'Could not verify active administrators' }, 500)
    if ((activeAdmins || []).length <= 1) return json({ error: 'The last active administrator cannot be removed' }, 409)
  }

  const now = new Date().toISOString()
  const { error: banError } = await adminClient.auth.admin.updateUserById(userId, { ban_duration: '876000h' })
  if (banError) return json({ error: 'Could not block this account from signing in' }, 500)

  const { error: profileError } = await adminClient
    .from('profiles')
    .update({ deleted_at: now, updated_at: now })
    .eq('id', userId)
  if (profileError) {
    const { error: unbanError } = await adminClient.auth.admin.updateUserById(userId, { ban_duration: 'none' })
    return json({
      error: unbanError
        ? 'Profile removal failed and sign-in access could not be restored; contact your administrator'
        : 'Profile removal failed; sign-in access was restored'
    }, 500)
  }

  return json({ user_id: userId, deleted_at: now })
})
