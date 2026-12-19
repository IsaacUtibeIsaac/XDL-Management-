import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// The CEO's break-glass switch. Off by default, needs a reason, switches itself off after 30 minutes.
export default function XdlOverride() {
  const [st, setSt] = useState(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  function load() {
    xdl('xdl_override_status').then(setSt).catch(e => setErr(e.message))
  }
  useEffect(() => { load() }, [])

  async function start() {
    setErr('')
    setBusy(true)
    try {
      await xdl('xdl_override_start', { p_reason: reason })
      setReason('')
      load()
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  async function stop() {
    setErr('')
    setBusy(true)
    try {
      await xdl('xdl_override_end')
      load()
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  return (
    <div>
      <h3>CEO override</h3>
      <p className="rai-lock">
        For rare cases, such as appointing the first HR head or acting against misuse of office. It is off by default,
        needs a written reason, ends by itself after 30 minutes, and every use is recorded in the activity log.
      </p>
      {err && <p className="auth-error">{err}</p>}
      {!st && !err && <p>Loading...</p>}
      {st && st.active && (
        <div className="rai-card">
          <p><b>Override is ON</b> until {new Date(st.expires_at).toLocaleTimeString()}.</p>
          <p>Reason: {st.reason}</p>
          <button type="button" disabled={busy} onClick={stop}>Switch off now</button>
        </div>
      )}
      {st && !st.active && (
        <div className="rai-card">
          <p>Override is off.</p>
          <input
            placeholder="Reason (at least 10 characters)"
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
          <button type="button" disabled={busy} onClick={start}>Switch on for 30 minutes</button>
        </div>
      )}
    </div>
  )
}
