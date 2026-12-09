'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { createClient, type SupabaseBrowserConfig } from '@/lib/supabase/client'

export function SignOutButton({ supabaseUrl, supabaseAnonKey }: SupabaseBrowserConfig) {
  const router = useRouter()
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    setIsSigningOut(true)
    await createClient({ supabaseUrl, supabaseAnonKey }).auth.signOut()
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={isSigningOut}
      className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none disabled:opacity-60"
    >
      {isSigningOut ? 'Signing out…' : 'Sign out'}
    </button>
  )
}
