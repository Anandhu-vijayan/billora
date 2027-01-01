'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Workspace = { id: string; name: string; account_type: string; created_at: string; created_via: string; role: string }
type Invoice = { id: string; workspace_id: string; batch_id: string | null; original_file_name: string | null; content_type: string | null; status: string; received_at: string }
type Job = { id: string; workspace_id: string; invoice_id: string | null; job_type: string; status: string; attempts: number; safe_error_code: string | null; created_at: string; updated_at: string; finished_at: string | null }
type Payload = { ok: boolean; workspaces: Workspace[]; invoices: Invoice[]; jobs: Job[]; error?: string }
type Consent = { enabled: boolean; notice: string; consentVersion: string; consentedAt: string | null }

const date = (value: string) => new Date(value).toLocaleString()
const titleCase = (value: string) => value.replaceAll('_', ' ')

export default function Dashboard() {
  const [data, setData] = useState<Payload | null>(null)
  const [selected, setSelected] = useState('')
  const [consent, setConsent] = useState<Consent | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'overview' | 'invoices' | 'activity' | 'privacy'>('overview')

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await fetch('/api/dashboard', { cache: 'no-store' })
      const payload = await response.json() as Payload
      if (!response.ok || !payload.ok) throw new Error(payload.error ?? 'Dashboard could not be loaded.')
      setData(payload)
      setSelected(current => current && payload.workspaces.some(w => w.id === current) ? current : payload.workspaces[0]?.id ?? '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dashboard could not be loaded.')
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const workspace = data?.workspaces.find(w => w.id === selected)
  const invoices = useMemo(() => (data?.invoices ?? []).filter(i => i.workspace_id === selected), [data, selected])
  const jobs = useMemo(() => (data?.jobs ?? []).filter(j => j.workspace_id === selected), [data, selected])
  const canManageConsent = workspace?.role === 'owner' || workspace?.role === 'admin'

  const loadConsent = useCallback(async () => {
    if (!selected || !canManageConsent) { setConsent(null); return }
    try {
      const response = await fetch(`/api/workspaces/${selected}/ai-consent`, { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok || !result.ok) throw new Error('AI privacy settings could not be loaded.')
      setConsent(result as Consent)
    } catch (err) { setError(err instanceof Error ? err.message : 'AI privacy settings could not be loaded.') }
  }, [selected, canManageConsent])

  useEffect(() => { void loadConsent() }, [loadConsent])

  async function changeConsent(enable: boolean) {
    if (!selected) return
    setBusy(true); setError('')
    try {
      const response = await fetch(`/api/workspaces/${selected}/ai-consent`, {
        method: enable ? 'PUT' : 'DELETE',
        headers: enable ? { 'Content-Type': 'application/json' } : undefined,
        body: enable ? JSON.stringify({ consent: true, version: consent?.consentVersion }) : undefined,
      })
      const result = await response.json()
      if (!response.ok || !result.ok) throw new Error(result.error?.code ?? 'Consent update failed.')
      await loadConsent()
    } catch (err) { setError(err instanceof Error ? err.message : 'Consent update failed.') }
    finally { setBusy(false) }
  }

  async function signOut() {
    await createClient().auth.signOut()
    window.location.assign('/')
  }

  const count = (status: string) => invoices.filter(i => i.status === status).length

  return (
    <main className="min-h-screen bg-[#f7f8f5] text-[#202521]">
      <header className="flex min-h-16 flex-wrap items-center gap-4 border-b border-black/10 bg-white px-5 sm:px-10">
        <a href="/" className="text-lg font-semibold tracking-tight">billora<span className="text-emerald-700">.</span></a>
        <span className="ml-auto text-xs uppercase tracking-wide text-black/45">Invoice operations</span>
        <button onClick={signOut} className="rounded-md border border-black/15 px-3 py-2 text-xs font-medium">Sign out</button>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Dashboard</h1><p className="mt-2 text-sm text-black/55">Your invoice intake and processing overview.</p></div>
          {data?.workspaces.length ? <select aria-label="Workspace" value={selected} onChange={e => setSelected(e.target.value)} className="min-w-56 rounded-md border border-black/15 bg-white px-3 py-2 text-sm">{data.workspaces.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select> : null}
        </div>
        {error && <p role="alert" className="mt-6 rounded-md border border-red-700/20 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {!data && !error && <p className="mt-10 text-sm text-black/55">Loading workspace…</p>}
        {data && data.workspaces.length === 0 && <section className="mt-8 max-w-2xl rounded-lg border border-black/10 bg-white p-6"><h2 className="text-lg font-semibold">No workspace is linked to this account yet</h2><p className="mt-2 text-sm leading-6 text-black/60">Your email sign-in succeeded, but this account is not a member of a web-accessible Billora workspace. WhatsApp-created workspaces are not automatically linked to an email account. We need to add a verified workspace-claim flow before exposing those invoices here.</p><a href="/" className="mt-5 inline-block text-sm font-semibold text-emerald-800 underline">Back to Billora home</a></section>}
        {workspace && <>
          <nav className="mt-8 flex flex-wrap gap-2 border-b border-black/10 pb-3">{(['overview','invoices','activity','privacy'] as const).map(item => <button key={item} onClick={() => setTab(item)} className={`rounded-md px-3 py-2 text-sm capitalize ${tab === item ? 'bg-emerald-900 text-white' : 'bg-white text-black/65 hover:bg-black/5'}`}>{item === 'privacy' ? 'AI & Privacy' : item}</button>)}</nav>
          {tab === 'overview' && <><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Total invoices', invoices.length],['Processed',count('completed')],['Needs review',count('needs_review')],['Failed',count('failed')]].map(([label,value]) => <div key={String(label)} className="rounded-lg border border-black/10 bg-white p-5"><p className="text-sm text-black/55">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></div>)}</div><section className="mt-6 rounded-lg border border-black/10 bg-white p-5"><h2 className="font-semibold">Recent processing activity</h2><Activity jobs={jobs.slice(0,6)} /></section></>}
          {tab === 'invoices' && <section className="mt-6 overflow-hidden rounded-lg border border-black/10 bg-white"><div className="border-b border-black/10 p-5"><h2 className="font-semibold">Uploaded invoices</h2><p className="mt-1 text-xs text-black/50">Latest 100 invoice records. Original files are not exposed here.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-black/[0.03] text-xs uppercase text-black/50"><tr><th className="px-5 py-3">File</th><th className="px-5 py-3">Received</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{invoices.map(i => <tr key={i.id} className="border-t border-black/5"><td className="max-w-xs truncate px-5 py-4 font-medium">{i.original_file_name || 'Unnamed file'}</td><td className="whitespace-nowrap px-5 py-4 text-black/60">{date(i.received_at)}</td><td className="px-5 py-4 text-black/60">{i.content_type || '—'}</td><td className="px-5 py-4"><span className="rounded-full bg-black/5 px-2.5 py-1 text-xs capitalize">{titleCase(i.status)}</span></td></tr>)}</tbody></table>{invoices.length === 0 && <p className="p-6 text-sm text-black/50">No invoices found in this workspace.</p>}</div></section>}
          {tab === 'activity' && <section className="mt-6 rounded-lg border border-black/10 bg-white p-5"><h2 className="font-semibold">Processing activity</h2><p className="mt-1 text-xs text-black/50">Based on persisted job status and safe error codes, not raw application logs.</p><Activity jobs={jobs} /></section>}
          {tab === 'privacy' && <section className="mt-6 max-w-3xl rounded-lg border border-black/10 bg-white p-5"><h2 className="font-semibold">Google Gemini invoice processing</h2>{canManageConsent ? consent ? <><p className="mt-3 text-sm leading-6 text-black/65">{consent.notice}</p><p className="mt-4 text-sm">Status: <strong>{consent.enabled ? 'Enabled' : 'Off'}</strong></p>{consent.consentedAt && <p className="mt-1 text-xs text-black/50">Consent recorded: {date(consent.consentedAt)}</p>}<button disabled={busy} onClick={() => void changeConsent(!consent.enabled)} className="mt-5 rounded-md bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : consent.enabled ? 'Withdraw consent' : 'I agree — enable Gemini'}</button><p className="mt-3 text-xs text-black/50">Only workspace owners and admins can change this setting. Enabling consent does not override the server-side AI plan/configuration gate.</p></> : <p className="mt-3 text-sm text-black/55">Loading privacy settings…</p> : <p className="mt-3 text-sm text-black/60">Only workspace owners and admins can view or change the Gemini consent setting.</p>}</section>}
        </>}
      </div>
    </main>
  )
}

function Activity({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return <p className="mt-4 text-sm text-black/50">No processing jobs recorded yet.</p>
  return <ol className="mt-4 divide-y divide-black/5">{jobs.map(job => <li key={job.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div><p className="text-sm font-medium capitalize">{titleCase(job.job_type)} · {titleCase(job.status)}</p><p className="mt-1 text-xs text-black/50">{date(job.updated_at)} · {job.attempts} attempt(s)</p>{job.safe_error_code && <p className="mt-1 text-xs text-red-700">Code: {job.safe_error_code}</p>}</div><span className="text-xs text-black/40">{job.invoice_id ? `Invoice ${job.invoice_id.slice(0,8)}` : 'Batch job'}</span></li>)}</ol>
}
