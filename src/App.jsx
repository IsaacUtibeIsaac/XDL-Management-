// XDL-MANAGEMENT app (repository XDL-MANAGEMENT): this file is src/App.jsx
import { useState, useEffect, useCallback } from 'react'
import { supabase, supabaseReady } from './lib/supabase.js'
import { fetchXdlMe, xdl } from './lib/xdl.js'
import Login from './screens/Login.jsx'
import AcceptInvite from './screens/AcceptInvite.jsx'
import Xdl from './screens/Xdl.jsx'
import PinLock from './features/security/PinLock.jsx'
import LegalGate from './features/legal/LegalGate.jsx'
import { recordSession } from './lib/psi.js'

// XDL-Management is its own app. Same Supabase project as Digital Ledger, but every action goes through
// database functions that check who you are, your rank and your team, and write to the activity log.
const LEVEL_OF = { sales: 'Marketer', support: 'Support', legal: 'Legal', general: 'General' }
const RANKS = [
  ['DepartmentHead', 'Department Head'],
  ['GroupSupervisor', 'Group Supervisor'],
  ['Supervisor', 'Supervisor'],
  ['Agent', 'Agent']
]
const rankLabel = rank => (RANKS.find(r => r[0] === rank) || [rank, rank])[1]

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState(null)
  const [depts, setDepts] = useState([])
  const [viewAs, setViewAs] = useState('')
  const [checked, setChecked] = useState(false)
  const [setupError, setSetupError] = useState('')

  const userId = session ? session.user.id : null
  const signOut = () => supabase.auth.signOut()

  // PSI: record this sign-in (device and network) for security monitoring
  useEffect(() => {
    if (me && me.status === 'active') recordSession('xdl')
  }, [me && me.email])

  useEffect(() => {
    if (!me || me.level !== 'Management') return
    xdl('xdl_departments_list').then(d => setDepts(d || [])).catch(() => setDepts([]))
  }, [me && me.level])

  useEffect(() => {
    if (!supabaseReady) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const refreshMe = useCallback(async () => {
    const r = await fetchXdlMe()
    setSetupError(r.error || '')
    setMe(r.me)
    setChecked(true)
    // HR reassignment notes: any note whose one day with Admin is up takes effect now.
    if (r.me && r.me.status === 'active') {
      supabase.rpc('xdl_hr_moves_sweep').then(() => {}, () => {})
    }
  }, [])

  // Check once after sign-in, then every minute, so a restriction takes effect quickly.
  useEffect(() => {
    if (!userId) { setMe(null); setChecked(false); return }
    setChecked(false)
    refreshMe()
    const id = setInterval(refreshMe, 60000)
    return () => clearInterval(id)
  }, [userId, refreshMe])

  // Record that this person signed in (once per browser session)
  useEffect(() => {
    if (!userId || !me || me.status !== 'active') return
    const key = 'xdl_logged_' + userId
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {}
    xdl('xdl_session_start').catch(() => {})
  }, [userId, me && me.status])

  if (!supabaseReady) {
    return (
      <div className="screen">
        <h2>Setup needed</h2>
        <p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the Vercel project settings, then redeploy.</p>
      </div>
    )
  }
  if (loading) return <div className="screen">Loading...</div>
  if (!session) return <Login />
  if (!checked) return <div className="screen">Loading...</div>

  if (setupError) {
    return (
      <div className="screen">
        <h2>Setup needed</h2>
        <p className="rai-lock">{setupError}</p>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    )
  }

  if (!me) {
    return (
      <div className="screen">
        <h2>No access</h2>
        <p>This email has not been invited. Ask Human Resources or Winfieldtec Management to invite you, then sign in again.</p>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    )
  }

  if (me.status === 'invited') {
    return <AcceptInvite email={session.user.email} onDone={refreshMe} onSignOut={signOut} />
  }

  if (me.status === 'restricted') {
    return (
      <div className="screen">
        <h2>Your access is restricted</h2>
        {me.reason && <p>Reason recorded: {me.reason}</p>}
        <p>Speak to your supervisor or Winfieldtec Management. This screen updates by itself when access is restored.</p>
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    )
  }

  if (me.status === 'terminated') {
    return (
      <div className="screen">
        <h2>Your appointment has ended</h2>
        {me.reason && <p>Reason recorded: {me.reason}</p>}
        <button type="button" onClick={signOut}>Sign out</button>
      </div>
    )
  }

  // Management can look at the app the way each department and rank sees it.
  let shown = me
  let previewLabel = ''
  if (me.level === 'Management' && viewAs) {
    const [deptId, rank] = viewAs.split('|')
    const d = depts.find(x => x.id === deptId)
    if (d) {
      previewLabel = `${d.name} · ${rankLabel(rank)}`
      shown = {
        ...me,
        level: LEVEL_OF[d.kind] || 'Support',
        rank,
        department: d.name,
        department_id: d.id,
        preview: true,
        queue: d.queue || '',
        activity_access: !!d.has_activity,
        psi_access: !!d.has_psi,
        is_admin: false,
        is_hr: !!d.is_hr,
        is_ceo: false,
        finance_access: d.queue === 'finance',
        fin_audit_access: !!d.has_fin_audit
      }
    }
  }

  function changeView(value) {
    setViewAs(value)
    if (!value) return
    const [deptId, rank] = value.split('|')
    const d = depts.find(x => x.id === deptId)
    if (d) supabase.rpc('xdl_log_preview', { p_role: `${d.name} · ${rankLabel(rank)}` })
  }

  return (
    <PinLock userId={userId} onForgot={signOut}>
      <LegalGate audience="staff">
      <div className="app-shell">
        <div className="app-main">
          <header className="app-topbar">
            <div className="app-topbar-title">XDL-Management</div>
            <div className="app-topbar-role">
              {me.level === 'Management' ? (
                <>
                  <span>Viewing as</span>
                  <select value={viewAs} onChange={e => changeView(e.target.value)}>
                    <option value="">Management</option>
                    {depts.filter(d => d.active !== false).map(d => RANKS.map(([r, name]) => (
                      <option key={d.id + r} value={d.id + '|' + r}>{d.name} · {name}</option>
                    )))}
                  </select>
                </>
              ) : (
                <span>{`${me.department} · ${rankLabel(me.rank)}${me.is_admin ? ' · Admin' : ''}`}</span>
              )}
              <button type="button" className="small" onClick={signOut}>Sign out</button>
            </div>
          </header>
          {previewLabel && (
            <div className="sync-banner">
              <span>Preview of {previewLabel}. Data loads with your Management access, so it can show more than that person sees. For a true permission test, sign in with a test account at that rank.</span>
              <button type="button" className="small" onClick={() => setViewAs('')}>Back to Management</button>
            </div>
          )}
          <main className="app-screen">
            <Xdl key={viewAs || 'management'} me={shown} />
          </main>
        </div>
      </div>
      </LegalGate>
    </PinLock>
  )
}
