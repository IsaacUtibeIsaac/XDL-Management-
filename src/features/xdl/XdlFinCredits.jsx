import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')
const CHANNEL = { bank_transfer: 'Bank transfer', card: 'Card', pos: 'POS', cash_deposit: 'Cash deposit', other: 'Other' }

// Settlement: Finance records a payment received, then a different, more senior person confirms the money has
// settled. Only the confirmation credits the merchant's wallet. Every step goes to the audit trail.
export default function XdlFinCredits({ me }) {
  const [box, setBox] = useState('pending')
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState('')
  const [note, setNote] = useState('')

  const [search, setSearch] = useState('')
  const [found, setFound] = useState([])
  const [form, setForm] = useState({ business: '', amount: '', ref: '', channel: 'bank_transfer', note: '' })

  async function load(b = box) {
    setErr('')
    try { setRows(await xdl('xdl_fin_credit_list', { p_status: b }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load(box) }, [box])

  async function find() {
    setErr('')
    try {
      const r = await xdl('xdl_fin_wallets', { p_q: search, p_limit: 20, p_offset: 0 })
      setFound(r.rows || [])
      if ((r.rows || []).length === 1) setForm(f => ({ ...f, business: r.rows[0].biz_id }))
    } catch (e) { setErr(e.message) }
  }

  async function record() {
    setErr(''); setMsg('')
    if (!form.business) { setErr('Find and choose the merchant first.'); return }
    try {
      await xdl('xdl_fin_credit_record', {
        p_business: form.business, p_amount: Number(form.amount), p_ref: form.ref, p_channel: form.channel, p_note: form.note
      })
      setMsg('Recorded. A more senior person must now confirm that the money has settled. Nothing has been credited yet.')
      setForm({ business: '', amount: '', ref: '', channel: 'bank_transfer', note: '' })
      setFound([]); setSearch('')
      setBox('pending'); await load('pending')
    } catch (e) { setErr(e.message) }
  }

  async function decide(id, outcome) {
    setErr(''); setMsg('')
    if (outcome === 'rejected' && !note.trim()) { setErr('Say why you are rejecting it.'); return }
    try {
      const bal = await xdl('xdl_fin_credit_confirm', { p_id: id, p_outcome: outcome, p_note: note })
      setMsg(outcome === 'settled' ? `Confirmed. The wallet now holds ${naira(bal)}.` : 'Rejected and recorded.')
      setOpen(''); setNote(''); await load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <p className="rai-lock">
        Record a payment when it arrives. A different, more senior person in Finance (Supervisor or above) or the CEO then confirms
        the money has settled, and only that credits the wallet. A repeated reference for the same merchant is refused.
      </p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {!me.is_ceo && (
        <div className="rai-card">
          <h3>Record a payment received</h3>
          <input placeholder="Find the merchant by business or owner name" value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && find()} />
          <button type="button" className="small" onClick={find}>Find</button>
          {found.length > 0 && (
            <select value={form.business} onChange={e => setForm({ ...form, business: e.target.value })}>
              <option value="">Choose the merchant</option>
              {found.map(f => <option key={f.biz_id} value={f.biz_id}>{f.biz_name} · wallet {naira(f.wallet)}</option>)}
            </select>
          )}
          <input inputMode="decimal" placeholder="Amount received in naira" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
          <input placeholder="Bank or payment reference" value={form.ref} onChange={e => setForm({ ...form, ref: e.target.value })} />
          <select value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })}>
            {Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input placeholder="Note (optional)" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} />
          <button type="button" onClick={record}>Record payment</button>
        </div>
      )}

      <div className="rai-row">
        {[['pending', 'Waiting to confirm'], ['settled', 'Settled'], ['rejected', 'Rejected']].map(([k, l]) => (
          <button key={k} type="button" className={box === k ? '' : 'small'} onClick={() => setBox(k)}>{l}</button>
        ))}
      </div>
      {rows.length === 0 && !err && <p>Nothing here.</p>}
      {rows.map(c => (
        <div key={c.id} className="rai-card">
          <b>{c.biz_name}</b> · {naira(c.amount)} · {CHANNEL[c.channel] || c.channel}
          <div>Reference {c.ref}{c.note ? ` · ${c.note}` : ''}</div>
          <div className="rai-lock">
            Recorded by {c.recorded_by} on {new Date(c.recorded_at).toLocaleString()}
            {c.decided_by ? ` · ${c.status} by ${c.decided_by}` : ''}{c.decision_note ? ` · ${c.decision_note}` : ''}
          </div>
          {c.status === 'pending' && (open === c.id ? (
            <>
              <input placeholder="Note (required when rejecting)" value={note} onChange={e => setNote(e.target.value)} />
              <button type="button" onClick={() => decide(c.id, 'settled')}>Confirm money has settled</button>
              <button type="button" className="small" onClick={() => decide(c.id, 'rejected')}>Reject</button>
              <button type="button" className="small" onClick={() => { setOpen(''); setNote('') }}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => { setOpen(c.id); setNote('') }}>Confirm or reject</button>
          ))}
        </div>
      ))}
    </div>
  )
}
