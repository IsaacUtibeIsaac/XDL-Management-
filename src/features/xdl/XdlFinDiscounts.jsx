import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// Discounts waiting for a decision. A discount is decided by someone more senior than the person who proposed it,
// or by the CEO. Every proposal and decision is written to the audit trail.
export default function XdlFinDiscounts({ me }) {
  const [box, setBox] = useState('pending')
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const [note, setNote] = useState('')

  async function load(b = box) {
    setErr('')
    try { setRows(await xdl('xdl_fin_discount_list', { p_status: b }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load(box) }, [box])

  async function decide(id, outcome) {
    setErr('')
    if (outcome === 'rejected' && !note.trim()) { setErr('Say why you are rejecting it.'); return }
    try {
      await xdl('xdl_fin_discount_decide', { p_id: id, p_outcome: outcome, p_note: note })
      setOpen(''); setNote(''); await load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="rai-row">
        {[['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, l]) => (
          <button key={k} type="button" className={box === k ? '' : 'small'} onClick={() => setBox(k)}>{l}</button>
        ))}
      </div>
      {err && <p className="auth-error">{err}</p>}
      {rows.length === 0 && !err && <p>Nothing here.</p>}
      {rows.map(d => (
        <div key={d.id} className="rai-card">
          <b>{d.biz_name}</b> · {new Date(d.month + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })} · {d.percent}%
          <div>{d.reason}</div>
          <div className="rai-lock">Proposed by {d.proposed_by}{d.decided_by ? ` · decided by ${d.decided_by}` : ''}{d.decision_note ? ` · ${d.decision_note}` : ''}</div>
          {d.status === 'pending' && (open === d.id ? (
            <>
              <input placeholder="Note (required when rejecting)" value={note} onChange={e => setNote(e.target.value)} />
              <button type="button" onClick={() => decide(d.id, 'approved')}>Approve</button>
              <button type="button" className="small" onClick={() => decide(d.id, 'rejected')}>Reject</button>
              <button type="button" className="small" onClick={() => { setOpen(''); setNote('') }}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => { setOpen(d.id); setNote('') }}>Decide</button>
          ))}
        </div>
      ))}
      <p className="rai-lock">Approved discounts are recorded here. Nothing applies them to a bill yet, because merchant billing has not been built.</p>
    </div>
  )
}
