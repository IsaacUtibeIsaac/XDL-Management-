import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// CEO only: appoint and remove Management staff. Every other hire goes through HR.
export default function XdlAppointments() {
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ email: '', name: '' })
  const [code, setCode] = useState(null)
  const [rm, setRm] = useState({ email: '', reason: '' })

  async function load() {
    setErr('')
    try { setRows(await xdl('xdl_mgmt_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function appoint() {
    setMsg(''); setErr(''); setCode(null)
    if (!form.email.trim()) { setErr('Enter their email.'); return }
    try {
      const c = await xdl('xdl_mgmt_appoint', { p_email: form.email, p_name: form.name })
      setCode({ email: form.email.trim().toLowerCase(), code: c })
      setForm({ email: '', name: '' })
      await load()
    } catch (e) { setErr(e.message) }
  }

  async function remove() {
    setMsg(''); setErr('')
    if (!rm.reason.trim()) { setErr('Give a reason. It is recorded in the activity log.'); return }
    try {
      await xdl('xdl_mgmt_remove', { p_email: rm.email, p_reason: rm.reason })
      setMsg('Removed. Recorded in the activity log.')
      setRm({ email: '', reason: '' })
      await load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <h3>Management appointments</h3>
      <p className="rai-lock">Only the CEO appoints or removes Management staff. Management oversees HR, budgets for the tools the business needs, plans expansion and sets staff pay.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {rows.length === 0 && !err && <p>No Management staff besides you yet.</p>}
      {rows.map(r => (
        <div key={r.email} className="rai-card">
          <b>{r.name || r.email}</b> <span className={'pill ' + (r.status === 'active' ? 'ok' : r.status === 'invited' ? 'warn' : 'bad')}>{r.status}</span>
          <div>{r.email}</div>
          {r.status !== 'terminated' && (rm.email === r.email ? (
            <>
              <input placeholder="Reason for removing" value={rm.reason} onChange={e => setRm({ ...rm, reason: e.target.value })} />
              <button type="button" onClick={remove}>Confirm removal</button>
              <button type="button" className="small" onClick={() => setRm({ email: '', reason: '' })}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => setRm({ email: r.email, reason: '' })}>Remove from Management</button>
          ))}
        </div>
      ))}

      <div className="rai-card">
        <h3>Appoint Management staff</h3>
        <input placeholder="Email address" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <button type="button" onClick={appoint}>Create invite</button>
        {code && (
          <div className="rai-card">
            <b>Invite code for {code.email}</b>
            <div style={{ fontSize: 24, letterSpacing: 4, margin: '6px 0' }}>{code.code}</div>
            <p className="rai-lock">Send it privately. They create an account with that same email and enter the code.</p>
          </div>
        )}
      </div>
    </div>
  )
}
