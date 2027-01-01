'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export default function LoginForm() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSent(false)
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      })
      if (authError) throw authError
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send sign-in link.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-65px)] w-full max-w-lg flex-col justify-center px-6 py-16">
      <Link href="/" className="mb-10 text-lg font-semibold tracking-tight">billora<span className="text-emerald-700">.</span></Link>
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Secure workspace access</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Sign in to Billora</h1>
      <p className="mt-3 text-sm leading-6 text-black/60">Enter your email and we’ll send you a one-time sign-in link. No password required.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label htmlFor="email" className="block text-sm font-medium">Email address</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-md border border-black/20 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-700" />
        <button disabled={busy} className="w-full rounded-md bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Sending link…' : 'Send sign-in link'}</button>
      </form>
      {sent && <p role="status" className="mt-5 rounded-md border border-emerald-800/20 bg-emerald-50 p-3 text-sm text-emerald-900">Check your inbox for the secure sign-in link. You can close this page after opening the email.</p>}
      {error && <p role="alert" className="mt-5 rounded-md border border-red-700/20 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <p className="mt-8 text-xs leading-5 text-black/50">Signing in does not automatically link a WhatsApp-only workspace. You’ll only see workspaces where your account has been added as a member.</p>
    </main>
  )
}
