import { createBrowserClient } from '@supabase/ssr'

export type SupabaseBrowserConfig = {
  supabaseUrl: string
  supabaseAnonKey: string
}

export function createClient({ supabaseUrl, supabaseAnonKey }: SupabaseBrowserConfig) {
  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}
