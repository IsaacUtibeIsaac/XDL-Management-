// XDL-MANAGEMENT app (repository XDL-MANAGEMENT): this file is src/App.jsx
import { useState, useEffect, useCallback } from 'react'
import { supabase, supabaseReady } from './lib/supabase.js'
import { fetchXdlMe, xdl } from './lib/xdl.js'
import Login from './screens/Login.jsx'
import AcceptInvite from './screens/AcceptInvite.jsx'
import Xdl from './screens/Xdl.jsx'
import PinLock from './features/security/PinLock.jsx'
import LegalGate from './features/legal/LegalGate.jsx'

// XDL-Management is its own app. Same Supabase project as Digital Ledger, but every action goes through
// database functions that check who you are, your rank and your team, and write to the activity log.
export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState(null)
  const [checked, setChecked] = useState(false)
  const [setupError, setSetupError] = useState('')

  const userId = session ? session.user.id : null
  const signOut = () => supabase.auth.signOut()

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
        <p>This email has not been invited. Ask your supervisor or Winfieldtec Management to invite you, then sign in again.</p>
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

  return (
    <PinLock userId={userId} onForgot={signOut}>
      <LegalGate audience="staff">
      <div className="app-shell">
        <div className="app-main">
          <header className="app-topbar">
            <div className="app-topbar-title">XDL-Management</div>
            <div className="app-topbar-role">
              <span>{me.level === 'Management' ? 'Management' : `${me.department} · ${me.rank === 'GroupSupervisor' ? 'Group Supervisor' : me.rank}`}</span>
              <button type="button" className="small" onClick={signOut}>Sign out</button>
            </div>
          </header>
          <main className="app-screen">
            <Xdl me={me} />
          </main>
        </div>
      </div>
      </LegalGate>
    </PinLock>
  )
}
