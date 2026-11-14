
import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// Activity log. Written by the database, not by this app, so it cannot be skipped.
// Management sees everything. Supervisors see their own actions and their team's.
export default function XdlAudit() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [more, setMore] = useState(false)
  const [err, setErr] = useState('')
  const PAGE = 50

  async function load(search = q) {
    setErr('')
    try {
      const r = await xdl('xdl_access_log_list', { p_limit: PAGE, p_offset: 0, p_q: search }) || []
      setRows(r)
      setMore(r.length === PAGE)
    } catch (e) { setErr(e.message) }
  }
  async function loadMore() {
    try {
      const r = await xdl('xdl_access_log_list', { p_limit: PAGE, p_offset: rows.length, p_q: q }) || []
      setRows([...rows, ...r])
      setMore(r.length === PAGE)
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load('') }, [])

  return (
    <div>
      <h3>Activity log</h3>
      <p className="rai-lock">
        Invites, restrictions and their reasons, assignments, targets, wallet credits, account views and sign-ins are all recorded here.
      </p>
      {err && <p className="auth-error">{err}</p>}
      <input placeholder="Search by person, action or reason" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && load(q)} />
      <button type="button" className="small" onClick={() => load(q)}>Search</button>
      {rows.length === 0 && !err && <p>Nothing recorded yet.</p>}
      {rows.map(r => (
        <div key={r.id} className="row">
          <span>
            <b>{r.actor_email}</b> {r.actor_level ? `(${r.actor_level})` : ''}: {r.action}
            {r.subject_email ? ` · ${r.subject_email}` : ''}
            {r.biz_name ? ` · ${r.biz_name}` : ''}
            {r.detail ? <div>Reason or detail: {r.detail}</div> : null}
          </span>
          <span>{new Date(r.at).toLocaleString()}</span>
        </div>
      ))}
      {more && <button type="button" onClick={loadMore}>Show more</button>}
    </div>
  )
}
