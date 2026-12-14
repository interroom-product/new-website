import { createClient } from '@supabase/supabase-js'

/**
 * Server-only client that bypasses RLS. Used by the webinar API routes and the
 * admin dashboard. Never import this from a client component.
 */
const NEXTPLAY_SUPABASE_PROJECT_REF = 'umgkdkunpdlnxboujhkx'

export function createServiceClient() {
  const supabaseUrl = process.env.NEXTPLAY_SUPABASE_URL ?? process.env.SUPABASE_URL
  const supabaseKey = process.env.NEXTPLAY_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  let configuredProjectRef = ''
  try {
    const parsedUrl = new URL(supabaseUrl ?? '')
    if (
      parsedUrl.protocol === 'https:' &&
      parsedUrl.hostname === `${NEXTPLAY_SUPABASE_PROJECT_REF}.supabase.co`
    ) {
      configuredProjectRef = NEXTPLAY_SUPABASE_PROJECT_REF
    }
  } catch {
    configuredProjectRef = ''
  }

  if (configuredProjectRef !== NEXTPLAY_SUPABASE_PROJECT_REF || !supabaseKey) {
    throw new Error('NextPlay Supabase configuration is unavailable for the approved project.')
  }

  return createClient(supabaseUrl!, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
