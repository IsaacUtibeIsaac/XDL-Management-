import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import { RANK_NAME } from './XdlHr.jsx'

// Admin and CEO: written notes from HR about moving someone. Admin has one day to approve or decline.
// If nobody answers, the move takes effect by itself and the log records that Admin was away and did not block it.
function hoursLeft(due) {
  const h = Math.max(0, Math.round((new Date(due).getTime() - Date.now()) / 3600000))
  return h + ' h left'
}

export default function XdlMoves() {
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const [feedback, setFeedback] = useState('')

  async function load() {
    setErr('')
    try { setRows(await xdl('xdl_hr_move_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function decide(id, outcome) {
    setErr('')
    if (outcome === 'declined' && !feedback.trim()) { setErr('Say why you are declining. HR will see it.'); return }
    try {
      await xdl('xdl_hr_move_decide', { p_id: id, p_outcome: outcome, p_feedback: feedback })
      setOpen(''); setFeedback('')
      await load()
    } catch (e) { setErr(e.message) }
  }

  const waiting = rows.filter(r => r.status === 'waiting')
  const done = rows.filter(r => r.status !== 'waiting')

  return (
    <div>
      <h3>Reassignment notes from HR</h3>
      <p className="rai-lock">You have one day to approve or decline. After that the move takes effect and the log shows you did not block it.</p>
      {err && <p className="auth-error">{err}</p>}
      {waiting.length === 0 && !err && <p>Nothing waiting.</p>}
      {waiting.map(m => (
        <div key={m.id} className="rai-card">
          <span className="pill warn">{hoursLeft(m.due_at)}</span> <b>{m.name || m.email}</b>
          <div>From {m.from_department} · {RANK_NAME[m.from_rank] || m.from_rank}</div>
          <div>To {m.to_department} · {RANK_NAME[m.to_rank] || m.to_rank}</div>
          <div>Note from {m.requested_by}: {m.note}</div>
          {open === m.id ? (
            <>
              <input placeholder="Feedback (required when declining)" value={feedback} onChange={e => setFeedback(e.target.value)} />
              <button type="button" onClick={() => decide(m.id, 'approved')}>Approve</button>
              <button type="button" className="small" onClick={() => decide(m.id, 'declined')}>Decline</button>
              <button type="button" className="small" onClick={() => { setOpen(''); setFeedback('') }}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => { setOpen(m.id); setFeedback('') }}>Respond</button>
          )}
        </div>
      ))}
      {done.length > 0 && <h3>Earlier</h3>}
      {done.map(m => (
        <div key={m.id} className="row">
          <span>
            {m.name || m.email} → {m.to_department} · {m.status === 'auto' ? 'took effect, Admin away and did not block' : m.status}
            {m.admin_feedback ? ` · ${m.admin_feedback}` : ''}
          </span>
        </div>
      ))}
      <button type="button" className="small" onClick={load}>Refresh</button>
    </div>
  )
}
