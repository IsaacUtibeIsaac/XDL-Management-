import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const STATUS = {
  draft: 'Draft',
  awaiting_approval: 'Awaiting approval',
  approved: 'Approved, not yet published',
  published: 'Published',
  retired: 'Retired'
}
const TONE = { draft: 'warn', awaiting_approval: 'warn', approved: 'ok', published: 'ok', retired: 'bad' }

// Legal department dashboard. Legal staff write and submit. Only Management approves and publishes.
export default function XdlLegal({ me }) {
  const isMgmt = me.level === 'Management'
  const [docs, setDocs] = useState([])
  const [open, setOpen] = useState(null)
  const [acc, setAcc] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [signed, setSigned] = useState('')
  const [reason, setReason] = useState('')
  const [effective, setEffective] = useState('')
  const [nd, setNd] = useState({ key: '', title: '', audience: 'merchant' })

  async function loadList() {
    setErr('')
    try { setDocs(await xdl('xdl_legal_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { loadList() }, [])

  async function openDoc(id) {
    setErr(''); setMsg(''); setAcc(null); setSigned(''); setReason(''); setEffective('')
    try {
      const d = await xdl('xdl_legal_get', { p_id: id })
      setOpen(d); setTitle(d.title); setBody(d.body)
      if (d.status === 'published' || d.status === 'retired') setAcc(await xdl('xdl_legal_acceptances', { p_id: id }))
    } catch (e) { setErr(e.message) }
  }

  // run an action, then reload the document and the list
  async function act(fn, args, done) {
    setErr(''); setMsg('')
    try {
      const r = await xdl(fn, args)
      setMsg(done)
      await loadList()
      await openDoc(typeof r === 'string' ? r : open.id)
    } catch (e) { setErr(e.message) }
  }

  async function createDoc() {
    setErr(''); setMsg('')
    try {
      const id = await xdl('xdl_legal_create', { p_key: nd.key, p_title: nd.title, p_audience: nd.audience, p_body: '' })
      setNd({ key: '', title: '', audience: 'merchant' })
      await loadList()
      await openDoc(id)
    } catch (e) { setErr(e.message) }
  }

  if (open) {
    const draft = open.status === 'draft'
    const placeholders = open.has_placeholders
    return (
      <div>
        <button type="button" className="small" onClick={() => { setOpen(null); loadList() }}>Back to documents</button>
        <h3>{open.title} <small>v{open.version}</small></h3>
        <div>
          <span className={'pill ' + (TONE[open.status] || '')}>{STATUS[open.status] || open.status}</span>
          {open.audience === 'merchant' ? ' For merchants (Digital Ledger)' : ' For staff (XDL-Management)'}
        </div>
        {err && <p className="auth-error">{err}</p>}
        {msg && <p className="rai-lock">{msg}</p>}
        {placeholders && <p className="rai-lock">This text still has [Insert ...] placeholders. Fill every one before it can be approved.</p>}

        {draft ? (
          <div>
            <input value={title} onChange={e => setTitle(e.target.value)} />
            <textarea rows={18} value={body} onChange={e => setBody(e.target.value)} placeholder="Paste or type the document text here" />
            <button type="button" onClick={() => act('xdl_legal_save', { p_id: open.id, p_title: title, p_body: body }, 'Draft saved.')}>Save draft</button>
            <button type="button" onClick={() => window.confirm('Send this version to Management for approval? You cannot edit it afterwards.') &&
              act('xdl_legal_save', { p_id: open.id, p_title: title, p_body: body }, 'Saved.').then(() =>
                act('xdl_legal_submit', { p_id: open.id }, 'Sent to Management for approval.'))}>
              Submit for approval
            </button>
          </div>
        ) : (
          <div className="rai-card" style={{ whiteSpace: 'pre-wrap', maxHeight: 360, overflow: 'auto' }}>{open.body}</div>
        )}

        {open.status === 'awaiting_approval' && (isMgmt ? (
          <div className="rai-card">
            <h3>Approve and sign off</h3>
            <input placeholder="Where is the signed copy kept? (file name, folder or reference)" value={signed} onChange={e => setSigned(e.target.value)} />
            <button type="button" onClick={() => act('xdl_legal_approve', { p_id: open.id, p_signed_ref: signed }, 'Approved and signed off.')}>Approve</button>
            <input placeholder="Reason for sending it back" value={reason} onChange={e => setReason(e.target.value)} />
            <button type="button" className="small" onClick={() => act('xdl_legal_return', { p_id: open.id, p_reason: reason }, 'Returned to draft.')}>Return to draft</button>
          </div>
        ) : <p>Waiting for Management to review.</p>)}

        {open.status === 'approved' && (
          <div className="rai-card">
            <div>Signed off by {open.approved_by} on {new Date(open.approved_at).toLocaleDateString()}. Signed copy: {open.signed_ref}</div>
            {isMgmt ? (
              <>
                <label>Effective date (empty means today)
                  <input type="date" value={effective} onChange={e => setEffective(e.target.value)} />
                </label>
                <button type="button" onClick={() => window.confirm('Publish this document to the apps?') &&
                  act('xdl_legal_publish', effective ? { p_id: open.id, p_effective: effective } : { p_id: open.id }, 'Published.')}>
                  Publish
                </button>
              </>
            ) : <p>Management will publish it.</p>}
          </div>
        )}

        {(open.status === 'published' || open.status === 'retired') && (
          <div className="rai-card">
            <div>Signed off by {open.approved_by}. Signed copy: {open.signed_ref}</div>
            {open.effective_date && <div>Effective from {open.effective_date}</div>}
            {acc && <div>Accepted by {acc.count} people{acc.recent.length > 0 ? ', latest: ' + acc.recent.slice(0, 5).map(r => r.email).join(', ') : ''}</div>}
            {open.status === 'published' && (
              <button type="button" className="small" onClick={() => act('xdl_legal_new_version', { p_key: open.doc_key }, 'New draft version started.')}>
                Start a new version
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <div>
      <h3>Legal documents</h3>
      <p className="rai-lock">Text is written here and approved by Management. The apps show only what is published.</p>
      {err && <p className="auth-error">{err}</p>}
      {docs.map(d => (
        <div key={d.id} className="row" onClick={() => openDoc(d.id)} style={{ cursor: 'pointer' }}>
          <span>
            <b>{d.title}</b> <small>v{d.version}</small>{' '}
            <span className={'pill ' + (TONE[d.status] || '')}>{STATUS[d.status] || d.status}</span>
            <div>{d.audience === 'merchant' ? 'Merchants' : 'Staff'}{d.has_placeholders ? ' · has [Insert] placeholders' : ''}{d.status === 'published' ? ` · accepted by ${d.accepted_count}` : ''}</div>
          </span>
          <span>›</span>
        </div>
      ))}
      <div className="rai-card">
        <h3>Add a document</h3>
        <input placeholder="Short key, for example merchant_agreement" value={nd.key} onChange={e => setNd({ ...nd, key: e.target.value })} />
        <input placeholder="Title" value={nd.title} onChange={e => setNd({ ...nd, title: e.target.value })} />
        <select value={nd.audience} onChange={e => setNd({ ...nd, audience: e.target.value })}>
          <option value="merchant">For merchants (Digital Ledger users)</option>
          <option value="staff">For staff (XDL-Management users)</option>
        </select>
        <button type="button" onClick={createDoc}>Create draft</button>
      </div>
    </div>
  )
}
