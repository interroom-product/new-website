'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { createClient, type SupabaseBrowserConfig } from '@/lib/supabase/client'

type Mode = 'sign-in' | 'sign-up'

export function AdminSignInForm({ supabaseUrl, supabaseAnonKey }: SupabaseBrowserConfig) {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('sign-in')
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error' | 'confirm'>('idle')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    const supabase = createClient({ supabaseUrl, supabaseAnonKey })

    setStatus('submitting')
    setMessage('')

    if (mode === 'sign-in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setStatus('error')
        setMessage(
          error.code === 'email_not_confirmed'
            ? 'Confirm your email address first, then sign in.'
            : 'Invalid email or password.',
        )
        return
      }
      router.refresh()
      return
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
      },
    })
    if (error) {
      setStatus('error')
      setMessage(
        error.code === 'weak_password'
          ? error.message
          : 'We could not create that account. Try a different email or a stronger password.',
      )
      return
    }
    setStatus('confirm')
    setMessage('Check your email to confirm your account. Then sign in to open the dashboard.')
  }

  return (
    <section className="mx-auto flex max-w-md flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{mode === 'sign-in' ? 'Admin sign in' : 'Create admin account'}</h1>
        <p className="mt-1 text-slate-600">Only approved administrator emails can open the webinar dashboard.</p>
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
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            required
            minLength={8}
            className="h-11 rounded-lg border border-slate-300 px-3 text-base text-slate-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          />
        </label>

        {message && (
          <p role={status === 'error' ? 'alert' : 'status'} className={status === 'error' ? 'text-sm text-red-700' : 'text-sm text-slate-700'}>
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'submitting'}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-violet-700 px-5 font-semibold text-white transition-colors hover:bg-violet-600 focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:outline-none disabled:opacity-60"
        >
          {status === 'submitting' ? 'Please wait…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
          setStatus('idle')
          setMessage('')
        }}
        className="self-start text-sm font-medium text-violet-700 underline-offset-4 hover:underline"
      >
        {mode === 'sign-in' ? 'Need an admin account? Create one' : 'Already have an account? Sign in'}
      </button>
    </section>
  )
}
