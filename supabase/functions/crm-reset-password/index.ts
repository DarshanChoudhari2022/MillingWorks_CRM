import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
  if (request.method !== 'POST') return json(405, { error: 'Use POST.' })

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return json(401, { error: 'Sign in again.' })
  const { data: { user }, error: authError } = await admin.auth.getUser(token)
  if (authError || !user) return json(401, { error: 'Sign in again.' })

  const crm = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    accessToken: async () => token,
  })
  const { data: caller, error: roleError } = await crm.from('crm_members').select('role').eq('id', user.id).maybeSingle()
  if (roleError) return json(500, { error: 'Could not verify your CRM role.' })
  if (caller?.role !== 'super_admin') return json(403, { error: 'Only a Super Admin can reset passwords.' })

  const body = await request.json().catch(() => null)
  const memberId = body?.memberId
  const password = body?.password
  if (typeof memberId !== 'string' || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(memberId)) {
    return json(400, { error: 'Choose a valid CRM team member.' })
  }
  if (typeof password !== 'string' || password.trim().length < 12 || new TextEncoder().encode(password).length > 72) {
    return json(400, { error: 'Use at least 12 characters and at most 72 UTF-8 bytes.' })
  }

  const { data: target, error: targetError } = await crm.from('crm_members').select('id').eq('id', memberId).maybeSingle()
  if (targetError) return json(500, { error: 'Could not verify the CRM team member.' })
  if (!target) return json(404, { error: 'CRM team member not found.' })

  const { error } = await admin.auth.admin.updateUserById(target.id, { password })
  if (error) return json(422, { error: 'Supabase rejected the new password. Try a different passphrase.' })
  return json(200, { updated: true })
})
