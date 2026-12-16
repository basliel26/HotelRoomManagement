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
    .select('role')
    .eq('id', callerData.user.id)
    .maybeSingle()
  if (callerProfileError || callerProfile?.role !== 'admin') {
    const host = (() => { try { return new URL(url).host } catch { return 'bad-url' } })()
    return json({ error: `Admin only (uid=${callerData.user.id}, role=${callerProfile?.role ?? 'no-profile'}, db=${host}, qerr=${callerProfileError?.message ?? 'none'})` }, 403)
  }

  let body: any
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON body' }, 400) }

  const email = String(body.email || '').trim().toLowerCase()
  const username = String(body.username || email.split('@')[0] || '').trim().toLowerCase()
  const fullName = String(body.full_name || '').trim()
  const role = body.role === 'admin' ? 'admin' : 'receptionist'
  const branchId = role === 'receptionist' ? String(body.branch_id || '').trim() : null
  const password = String(body.password || '')

  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: 'Valid email required' }, 400)
  if (!username) return json({ error: 'Username required' }, 400)
  if (password.length < 6) return json({ error: 'Password must be at least 6 characters' }, 400)
  if (role === 'receptionist' && !branchId) return json({ error: 'Branch required for receptionist' }, 400)

  const { data: usernameTaken } = await adminClient.from('profiles').select('id').eq('username', username).maybeSingle()
  if (usernameTaken) return json({ error: 'Username already used' }, 409)

  if (role === 'receptionist') {
    const { data: branch } = await adminClient.from('branches').select('id').eq('id', branchId).maybeSingle()
    if (!branch) return json({ error: 'Branch not found' }, 400)
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  })
  if (createError) return json({ error: createError.message }, 400)
  const userId = created.user?.id
  if (!userId) return json({ error: 'Created user ID missing' }, 500)

  const { error: profileError } = await adminClient.from('profiles').upsert({
    id: userId,
    username,
    full_name: fullName,
    role,
    branch_id: branchId
  }, { onConflict: 'id' })
  if (profileError) {
    await adminClient.auth.admin.deleteUser(userId)
    return json({ error: profileError.message }, 500)
  }

  return json({ user_id: userId, email, username, role, branch_id: branchId })
})
