import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')

// Internal Audit: every financial decision, who made it and when. Cannot be edited or deleted.
// Open to Internal Audit and the CEO only.
export default function XdlFinAudit() {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')

  async function load(search = q, offset = 0) {
    setErr('')
    try {
      const r = await xdl('xdl_fin_audit_list', { p_limit: 100, p_offset: offset, p_q: search }) || []
      setRows(offset === 0 ? r : [...rows, ...r])
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load('') }, [])

  return (
    <div>
      <h3>Financial audit trail</h3>
      <p className="rai-lock">Financial decisions only: subscriptions, discounts and, soon, wallet credits and settlement. Nobody can edit or delete an entry.</p>
      {err && <p className="auth-error">{err}</p>}
      <input placeholder="Search by person, action, merchant or detail" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && load(q)} />
      <button type="button" className="small" onClick={() => load(q)}>Search</button>
      {rows.length === 0 && !err && <p>No financial decisions recorded yet.</p>}
      {rows.map(a => (
        <div key={a.id} className="rai-card">
          <b>{a.action}</b>{a.biz_name ? ` · ${a.biz_name}` : ''}{a.amount != null ? ` · ${a.action.startsWith('discount') ? a.amount + '%' : naira(a.amount)}` : ''}
          <div>{a.detail}</div>
          <div className="rai-lock">{new Date(a.at).toLocaleString()} · {a.actor_email} ({a.actor_rank}{a.actor_department ? `, ${a.actor_department}` : ''})</div>
        </div>
      ))}
      {rows.length > 0 && rows.length % 100 === 0 && <button type="button" onClick={() => load(q, rows.length)}>Show more</button>}
    </div>
  )
}
