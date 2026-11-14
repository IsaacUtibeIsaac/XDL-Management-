import { useState } from 'react'
import { xdl } from '../lib/xdl.js'

export default function AcceptInvite({ email, onDone, onSignOut }) {
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setMsg('')
    if (!code.trim()) { setMsg('Enter your invite code.'); return }
    setBusy(true)
    try {
      const r = await xdl('xdl_accept_invite', { p_code: code })
      if (r && r.ok) onDone()
      else setMsg((r && r.message) || 'That did not work.')
    } catch (e) { setMsg(e.message) }
    setBusy(false)
  }

  return (
    <div className="screen auth-card">
      <h2>Enter your invite code</h2>
      <p>Signed in as {email}. Your supervisor or Winfieldtec Management gave you a code for this email. It works for 7 days.</p>
      <input placeholder="Invite code" value={code} onChange={e => setCode(e.target.value.toUpperCase())}
        onKeyDown={e => { if (e.key === 'Enter') submit() }} />
      {msg && <p className="auth-error">{msg}</p>}
      <button type="button" className="big" onClick={submit} disabled={busy}>{busy ? 'Please wait...' : 'Continue'}</button>
      <button type="button" className="small" onClick={onSignOut}>Sign out</button>
    </div>
  )
}

