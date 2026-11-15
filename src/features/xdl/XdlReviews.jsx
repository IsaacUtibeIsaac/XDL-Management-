import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const KIND = { legal: 'Legal', staff: 'Staff', finance: 'Finance', psi: 'PSI' }

// Admin and CEO: decisions that department heads have already made, waiting for a second look.
// Admin reviews afterwards. Nothing here blocks the decision itself.
export default function XdlReviews({ me }) {
  const isCeo = me.level === 'Management'
  const [filter, setFilter] = useState('pending')
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const [note, setNote] = useState('')

  async function load(f = filter) {
    setErr('')
    try { setRows(await xdl('xdl_review_list', { p_status: f }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load(filter) }, [filter])

  async function decide(id, outcome) {
    setErr('')
    try {
      await xdl('xdl_review_decide', { p_id: id, p_outcome: outcome, p_note: note })
      setOpen(''); setNote('')
      await load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <h3>Decisions to review</h3>
      <div className="rai-row">
        {[['pending', 'Pending'], ['flagged', 'Flagged'], ['all', 'All']].map(([k, l]) => (
          <button key={k} type="button" className={filter === k ? '' : 'small'} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {err && <p className="auth-error">{err}</p>}
      {rows.length === 0 && !err && <p>Nothing here.</p>}
      {rows.map(r => (
        <div key={r.id} className="rai-card">
          <span className={'pill ' + (r.status === 'flagged' ? 'bad' : r.status === 'reviewed' ? 'ok' : 'warn')}>{r.status}</span>{' '}
          <b>{KIND[r.kind] || r.kind}</b>
          <div>{r.summary}</div>
          <div>Decided by {r.decided_by} on {new Date(r.decided_at).toLocaleString()}</div>
          {r.reviewed_by && <div>Reviewed by {r.reviewed_by}{r.note ? ': ' + r.note : ''}</div>}
          {(r.status === 'pending' || (r.status === 'flagged' && isCeo)) && (open === r.id ? (
            <>
              <input placeholder={isCeo && r.status === 'flagged' ? 'Note on how this was settled' : 'Note (required when flagging)'} value={note} onChange={e => setNote(e.target.value)} />
              <button type="button" onClick={() => decide(r.id, 'reviewed')}>{isCeo && r.status === 'flagged' ? 'Close' : 'Mark reviewed'}</button>
              {r.status === 'pending' && <button type="button" className="small" onClick={() => decide(r.id, 'flagged')}>Flag a concern</button>}
              <button type="button" className="small" onClick={() => { setOpen(''); setNote('') }}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => { setOpen(r.id); setNote('') }}>Review</button>
          ))}
        </div>
      ))}
      <button type="button" className="small" onClick={() => load()}>Refresh</button>
    </div>
  )
}
