import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// CEO: appoint and remove Admins. An Admin reviews decisions and oversees every department.
export default function XdlAdmins() {
  const [admins, setAdmins] = useState([])
  const [staff, setStaff] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [pick, setPick] = useState('')
  const [reason, setReason] = useState('')
  const [rm, setRm] = useState({ email: '', reason: '' })

  async function load() {
    setErr('')
    try {
      setAdmins(await xdl('xdl_admin_list') || [])
      const s = await xdl('xdl_staff_list', { p_q: '', p_limit: 200, p_offset: 0 })
      setStaff((s && s.rows) || [])
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function run(fn, args, done) {
    setMsg(''); setErr('')
    try { await xdl(fn, args); setMsg(done); await load(); return true } catch (e) { setErr(e.message); return false }
  }

  const activeAdmins = new Set(admins.filter(a => a.status === 'active').map(a => a.email))
  const candidates = staff.filter(s => s.status === 'active' && !activeAdmins.has(s.email))

  return (
    <div>
      <h3>Admins</h3>
      <p className="rai-lock">Admins oversee every department and review decisions that department heads have already made. Only active staff can be made Admin.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {admins.filter(a => a.status === 'active').length === 0 && <p>No Admin has been appointed yet.</p>}
      {admins.filter(a => a.status === 'active').map(a => (
        <div key={a.email} className="rai-card">
          <b>{a.name || a.email}</b>
          <div>{a.email} · {a.department || 'No department'}{a.rank ? ' · ' + a.rank : ''}</div>
          <div>Appointed by {a.appointed_by} on {new Date(a.appointed_at).toLocaleDateString()}. Reason: {a.reason}</div>
          {rm.email === a.email ? (
            <>
              <input placeholder="Reason for removing this Admin" value={rm.reason} onChange={e => setRm({ ...rm, reason: e.target.value })} />
              <button type="button" onClick={async () => { if (await run('xdl_admin_remove', { p_email: a.email, p_reason: rm.reason }, 'Admin removed.')) setRm({ email: '', reason: '' }) }}>Confirm removal</button>
              <button type="button" className="small" onClick={() => setRm({ email: '', reason: '' })}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => setRm({ email: a.email, reason: '' })}>Remove Admin</button>
          )}
        </div>
      ))}

      <div className="rai-card">
        <h3>Appoint an Admin</h3>
        <select value={pick} onChange={e => setPick(e.target.value)}>
          <option value="">Choose an active staff member</option>
          {candidates.map(s => <option key={s.email} value={s.email}>{s.name || s.email} · {s.department} · {s.rank}</option>)}
        </select>
        <input placeholder="Reason for appointing" value={reason} onChange={e => setReason(e.target.value)} />
        <button type="button" onClick={async () => {
          if (!pick) { setErr('Choose a person.'); return }
          if (await run('xdl_admin_appoint', { p_email: pick, p_reason: reason }, 'Admin appointed.')) { setPick(''); setReason('') }
        }}>Appoint</button>
      </div>

      {admins.filter(a => a.status === 'removed').length > 0 && (
        <>
          <h3>Former Admins</h3>
          {admins.filter(a => a.status === 'removed').map(a => (
            <div key={a.email} className="row"><span>{a.name || a.email} · removed by {a.removed_by}. {a.reason}</span></div>
          ))}
        </>
      )}
    </div>
  )
}
