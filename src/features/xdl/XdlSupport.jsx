
import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import { naira, ago, stageTone } from './xdlUtils.jsx'

const KIND = { issue: 'Issue', document: 'Document', note: 'Note' }

// Support (and Management): find an account, record issues and documents handled, resolve them.
export default function XdlSupport() {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState(null)
  const [notes, setNotes] = useState([])
  const [kind, setKind] = useState('issue')
  const [body, setBody] = useState('')
  const [err, setErr] = useState('')

  async function search() {
    setErr('')
    try { setRows(await xdl('xdl_support_search', { p_q: q }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { search() }, [])

  async function openBiz(r) {
    setOpen(r)
    setErr('')
    try { setNotes(await xdl('xdl_notes', { p_business: r.biz_id }) || []) } catch (e) { setErr(e.message) }
  }

  async function addNote() {
    try {
      await xdl('xdl_note_add', { p_business: open.biz_id, p_kind: kind, p_body: body })
      setBody('')
      setNotes(await xdl('xdl_notes', { p_business: open.biz_id }) || [])
      search()
    } catch (e) { setErr(e.message) }
  }

  async function resolve(id) {
    try {
      await xdl('xdl_note_resolve', { p_id: id })
      setNotes(await xdl('xdl_notes', { p_business: open.biz_id }) || [])
      search()
    } catch (e) { setErr(e.message) }
  }

  if (open) {
    return (
      <div>
        <button type="button" className="small" onClick={() => { setOpen(null); search() }}>Back to accounts</button>
        <h3>{open.biz_name}</h3>
        <div>{open.owner_name || 'No owner name'} · {open.owner_email}</div>
        <div>
          <span className={'pill ' + stageTone(open.stage)}>{open.stage}</span> · {open.staff} staff · wallet {naira(open.wallet)} · last activity {ago(open.last_activity)}
        </div>
        {open.marketer_email && <div>Marketer: {open.marketer_email}</div>}
        {err && <p className="auth-error">{err}</p>}

        <div className="rai-card">
          <h3>Record an issue, document or note</h3>
          <select value={kind} onChange={e => setKind(e.target.value)}>
            <option value="issue">Issue (technical or service)</option>
            <option value="document">Document handled (for example a mandate)</option>
            <option value="note">Note</option>
          </select>
          <textarea rows={3} placeholder="What happened, and what was done?" value={body} onChange={e => setBody(e.target.value)} />
          <button type="button" onClick={addNote}>Save</button>
        </div>

        {notes.length === 0 && <p>Nothing recorded for this account yet.</p>}
        {notes.map(n => (
          <div key={n.id} className="row">
            <span>
              <b>{KIND[n.kind] || n.kind}</b> <span className={'pill ' + (n.status === 'open' ? 'warn' : 'ok')}>{n.status}</span>
              <div>{n.body}</div>
              <div>{n.author} · {new Date(n.created_at).toLocaleString()}</div>
            </span>
            {n.status === 'open' && <button type="button" className="small" onClick={() => resolve(n.id)}>Resolve</button>}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <h3>Customer accounts</h3>
      {err && <p className="auth-error">{err}</p>}
      <input placeholder="Search by business name, owner name or email" value={q}
        onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} />
      <button type="button" onClick={search}>Search</button>
      {rows.length === 0 && !err && <p>No accounts found.</p>}
      {rows.map(r => (
        <div key={r.biz_id} className="row" onClick={() => openBiz(r)} style={{ cursor: 'pointer' }}>
          <span>
            <b>{r.biz_name}</b> <span className={'pill ' + stageTone(r.stage)}>{r.stage}</span>
            {r.open_issues > 0 && <span className="pill bad"> {r.open_issues} open</span>}
            <div>{r.owner_name || 'No owner name'} · {r.owner_email}</div>
            <div>Last activity {ago(r.last_activity)}</div>
          </span>
          <span>›</span>
        </div>
      ))}
    </div>
  )
}
