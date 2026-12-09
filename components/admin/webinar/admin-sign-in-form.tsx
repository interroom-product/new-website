'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { createClient, type SupabaseBrowserConfig } from '@/lib/supabase/client'

export function AdminSignInForm({ supabaseUrl, supabaseAnonKey }: SupabaseBrowserConfig) {
  const router = useRouter()
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')

    setStatus('submitting')
    setMessage('')

    const { error } = await createClient({ supabaseUrl, supabaseAnonKey }).auth.signInWithPassword({ email, password })
    if (error) {
      setStatus('error')
      setMessage('Invalid email or password.')
      return
    }
    router.refresh()
  }

  return (
    <section className="mx-auto flex max-w-md flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Admin sign in</h1>
        <p className="mt-1 text-slate-600">Sign in with your administrator account to view webinar registrations.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className="h-11 rounded-lg border border-slate-300 px-3 text-base text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="h-11 rounded-lg border border-slate-300 px-3 text-base text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          />
        </label>

        {status === 'error' && (
          <p role="alert" className="text-sm text-red-700">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-700 px-5 font-semibold text-white transition-colors hover:bg-violet-600 focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-none disabled:opacity-60"
        >
          {status === 'submitting' ? 'Please wait…' : 'Sign in'}
        </button>
      </form>
    </section>
  )
}
