import { NextResponse } from 'next/server'
import { getAuthenticatedUserId } from '@/lib/supabase/server-session'
import { getSupabaseAdmin } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'no-store' }

export async function GET() {
  const userId = await getAuthenticatedUserId()
  if (!userId) return NextResponse.json({ ok: false, error: 'UNAUTHENTICATED' }, { status: 401, headers })

  const db = getSupabaseAdmin()
  const { data: memberships, error: membershipError } = await db.from('workspace_members')
    .select('workspace_id,role').eq('user_id', userId)
  if (membershipError) return NextResponse.json({ ok: false, error: 'WORKSPACE_LOOKUP_FAILED' }, { status: 500, headers })

  const memberRows = memberships ?? []
  const ids = memberRows.map(row => row.workspace_id)
  if (ids.length === 0) return NextResponse.json({ ok: true, workspaces: [], invoices: [], jobs: [] }, { headers })

  const { data: workspaces, error: workspaceError } = await db.from('workspaces')
    .select('id,name,account_type,created_at,created_via').in('id', ids).order('created_at', { ascending: true })
  if (workspaceError) return NextResponse.json({ ok: false, error: 'WORKSPACE_LOOKUP_FAILED' }, { status: 500, headers })

  const [invoiceResult, jobResult] = await Promise.all([
    db.from('invoices').select('id,workspace_id,batch_id,original_file_name,content_type,status,received_at')
      .in('workspace_id', ids).neq('status', 'deleted').order('received_at', { ascending: false }).limit(100),
    db.from('processing_jobs').select('id,workspace_id,invoice_id,job_type,status,attempts,safe_error_code,created_at,updated_at,finished_at')
      .in('workspace_id', ids).order('updated_at', { ascending: false }).limit(100),
  ])
  if (invoiceResult.error || jobResult.error) {
    return NextResponse.json({ ok: false, error: 'DASHBOARD_DATA_UNAVAILABLE' }, { status: 500, headers })
  }

  const roleByWorkspace = new Map(memberRows.map(row => [row.workspace_id, row.role]))
  return NextResponse.json({
    ok: true,
    workspaces: (workspaces ?? []).map(workspace => ({
      ...workspace,
      role: roleByWorkspace.get(workspace.id) ?? 'member',
    })),
    invoices: invoiceResult.data ?? [],
    jobs: jobResult.data ?? [],
  }, { headers })
}
