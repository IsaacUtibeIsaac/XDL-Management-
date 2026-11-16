import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const CATEGORY = {
  receipt: 'Receipt problem',
  feature: 'A feature is behaving wrongly',
  slow: 'The app is slow or pages load slowly',
  password: 'Password or forgot password',
  edit_request: 'A record needs editing (documents may be needed)',
  other: 'Something else'
}
const HINT = {
  receipt: 'Receipt problems go to Finance.',
  feature: 'Feature problems go to Product & Engineering.',
  slow: 'Slowness goes to Product & Engineering.',
  password: 'Ask the owner to use "Forgot password" on the sign-in page. Never ask for, or accept, a password.',
  edit_request: 'Note which documents are needed before the edit can be made, and mark the ticket as waiting for documents.',
  other: ''
}
const STATUS = { open: 'Open', forwarded: 'Forwarded', waiting_documents: 'Waiting for documents', resolved: 'Resolved, to close', closed: 'Closed' }
const TONE = { open: 'warn', forwarded: 'warn', waiting_documents: 'bad', resolved: 'ok', closed: 'ok' }
const QUEUE = { support: 'Support', finance: 'Finance', engineering: 'Product & Engineering' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Support desk. Support works from the Business ID and sees almost nothing about the merchant.
// Finance and Product & Engineering answer the tickets forwarded to them.
export default function XdlTickets({ me }) {
  const isSupport = me.queue === 'support'
  const canAnswer = me.queue === 'finance' || me.queue === 'engineering'
  const [list, setList] = useState([])
  const [filter, setFilter] = useState('active')
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  const [bizId, setBizId] = useState('')
  const [found, setFound] = useState(null)
  const [nt, setNt] = useState({ category: 'receipt', summary: '', details: '' })
  const [note, setNote] = useState('')
  const [docs, setDocs] = useState(false)
  const [fwd, setFwd] = useState('finance')
  const [fb, setFb] = useState({ outcome: 'resolved', body: '' })

  async function load(f = filter) {
    setErr('')
    try { setList(await xdl('xdl_ticket_list', { p_status: f }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load(filter) }, [filter])

  async function openTicket(id) {
    setErr(''); setMsg(''); setNote(''); setDocs(false); setFb({ outcome: 'resolved', body: '' })
    try { setOpen(await xdl('xdl_ticket_get', { p_id: id })) } catch (e) { setErr(e.message) }
  }
  async function act(fn, args, done) {
    setErr(''); setMsg('')
    try { await xdl(fn, args); setMsg(done); await load(); await openTicket(open.id) } catch (e) { setErr(e.message) }
  }

  async function lookup() {
    setErr(''); setMsg(''); setFound(null)
    if (!UUID.test(bizId.trim())) { setErr('A Business ID looks like f988d264-ec0d-4ef1-a3b6-7d9ae3807a2b.'); return }
    try { setFound(await xdl('xdl_support_lookup', { p_business: bizId.trim() })) } catch (e) { setErr(e.message) }
  }
  async function createTicket() {
    setErr(''); setMsg('')
    try {
      const id = await xdl('xdl_ticket_create', { p_business: found.biz_id, p_category: nt.category, p_summary: nt.summary, p_details: nt.details })
      setNt({ category: 'receipt', summary: '', details: '' }); setFound(null); setBizId('')
      await load()
      await openTicket(id)
    } catch (e) { setErr(e.message) }
  }

  if (open) {
    const closed = open.status === 'closed'
    return (
      <div>
        <button type="button" className="small" onClick={() => { setOpen(null); load() }}>Back to tickets</button>
        <h3>Ticket {open.ticket_no}: {open.summary}</h3>
        <div>
          <span className={'pill ' + (TONE[open.status] || '')}>{STATUS[open.status] || open.status}</span>{' '}
          {CATEGORY[open.category]} · now with {QUEUE[open.queue]}
        </div>
        <div>Business ID: {open.business_id}</div>
        {open.details && <p>{open.details}</p>}
        {HINT[open.category] && <p className="rai-lock">{HINT[open.category]}</p>}
        {err && <p className="auth-error">{err}</p>}
        {msg && <p className="rai-lock">{msg}</p>}

        {open.updates.map(u => (
          <div key={u.id} className="row">
            <span>
              <b>{u.kind.replace(/_/g, ' ')}</b> · {u.by_email} ({QUEUE[u.by_queue] || u.by_queue})
              {u.body && <div>{u.body}</div>}
            </span>
            <span>{new Date(u.at).toLocaleString()}</span>
          </div>
        ))}

        {isSupport && !closed && (
          <div className="rai-card">
            <h3>Support actions</h3>
            <textarea rows={2} placeholder="Add a note" value={note} onChange={e => setNote(e.target.value)} />
            <label><input type="checkbox" checked={docs} onChange={e => setDocs(e.target.checked)} /> Waiting for documents from the merchant</label>
            <button type="button" onClick={() => act('xdl_ticket_note', { p_id: open.id, p_body: note, p_waiting_documents: docs }, 'Note added.')}>Add note</button>
            <select value={fwd} onChange={e => setFwd(e.target.value)}>
              <option value="finance">Forward to Finance</option>
              <option value="engineering">Forward to Product & Engineering</option>
            </select>
            <button type="button" onClick={() => act('xdl_ticket_forward', { p_id: open.id, p_queue: fwd, p_note: note }, 'Forwarded.')}>Forward</button>
            <button type="button" className="small" onClick={() => act('xdl_ticket_close', { p_id: open.id, p_note: note }, 'Closed.')}>Close ticket</button>
          </div>
        )}
        {isSupport && closed && (
          <button type="button" className="small" onClick={() => act('xdl_ticket_reopen', { p_id: open.id, p_note: note }, 'Reopened.')}>Reopen</button>
        )}

        {canAnswer && open.queue === me.queue && !closed && (
          <div className="rai-card">
            <h3>Your answer to Support</h3>
            <select value={fb.outcome} onChange={e => setFb({ ...fb, outcome: e.target.value })}>
              <option value="resolved">Resolved</option>
              <option value="documents">Documents are needed first</option>
              <option value="info">More information is needed</option>
            </select>
            <textarea rows={3} placeholder="What was found, or what is needed?" value={fb.body} onChange={e => setFb({ ...fb, body: e.target.value })} />
            <button type="button" onClick={() => act('xdl_ticket_feedback', { p_id: open.id, p_outcome: fb.outcome, p_body: fb.body }, 'Sent back to Support.')}>Send answer</button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <h3>{isSupport ? 'Support desk' : canAnswer ? `Tickets for ${QUEUE[me.queue]}` : 'Support tickets'}</h3>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {isSupport && (
        <div className="rai-card">
          <h3>Find an account by Business ID</h3>
          <p className="rai-lock">The owner reads the Business ID from the Wallet screen. You will see only the account's stage and last activity, never names, emails, wallet or sales.</p>
          <input placeholder="Business ID" value={bizId} onChange={e => setBizId(e.target.value)} />
          <button type="button" onClick={lookup}>Look up</button>
          {found && !found.found && <p>No account has that Business ID.</p>}
          {found && found.found && (
            <>
              <div><b>Account found.</b> Stage: {found.stage} · {found.open_tickets} open ticket(s)</div>
              <select value={nt.category} onChange={e => setNt({ ...nt, category: e.target.value })}>
                {Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {HINT[nt.category] && <p className="rai-lock">{HINT[nt.category]}</p>}
              <input placeholder="Short summary" value={nt.summary} onChange={e => setNt({ ...nt, summary: e.target.value })} />
              <textarea rows={3} placeholder="Details (never write a password here)" value={nt.details} onChange={e => setNt({ ...nt, details: e.target.value })} />
              <button type="button" onClick={createTicket}>Open ticket</button>
            </>
          )}
        </div>
      )}

      <div className="rai-row">
        {[['active', 'Active'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => (
          <button key={k} type="button" className={filter === k ? '' : 'small'} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {list.length === 0 && !err && <p>No tickets here.</p>}
      {list.map(t => (
        <div key={t.id} className="row" onClick={() => openTicket(t.id)} style={{ cursor: 'pointer' }}>
          <span>
            <b>#{t.ticket_no}</b> {t.summary} <span className={'pill ' + (TONE[t.status] || '')}>{STATUS[t.status] || t.status}</span>
            <div>{CATEGORY[t.category]} · with {QUEUE[t.queue]} · {new Date(t.updated_at).toLocaleString()}</div>
          </span>
          <span>›</span>
        </div>
      ))}
    </div>
  )
}
