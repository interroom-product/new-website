import { createClient } from '@supabase/supabase-js'

/**
 * Server-only client that bypasses RLS. Used by the webinar API routes and the
 * admin dashboard. Never import this from a client component.
 */
export function createServiceClient() {
  return createClient(process.env.NEXTPLAY_SUPABASE_URL!, process.env.NEXTPLAY_SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
