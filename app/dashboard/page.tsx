import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getAuthenticatedUserId } from '@/lib/supabase/server-session'
import Dashboard from './dashboard'

export const metadata: Metadata = { title: 'Workspace dashboard' }
export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const userId = await getAuthenticatedUserId()
  if (!userId) redirect('/login')
  return <Dashboard />
}
