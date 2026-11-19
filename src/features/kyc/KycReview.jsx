import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase.js'
import { ago } from '../xdl/xdlUtils.jsx'

function friendly(msg) {
  if (/does not exist|schema cache/i.test(msg || '')) {
    return 'Run supabase/kyc.sql and supabase/kyc_xdl_access.sql in Supabase (SQL Editor) first.'
  }
  if (/not allowed/i.test(msg || '')) return 'Your department is not set up to review KYC.'
  return msg
}

// One merchant's submission: details, private documents, and the decision.
function Submission({ item, onDone }) {
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const d = item.details || {}

  async function view(path) {
    setErr('')
    const { data, error } = await supabase.storage.from('kyc-documents').createSignedUrl(path, 60)
    if (error || !data) return setErr(friendly(error && error.message) || 'Could not open the document.')
    window.open(data.signedUrl, '_blank', 'noopener')
  }

  async function decide(decision) {
    setErr('')
    if (decision === 'verified' && !window.confirm('Approve ' + item.business_name + '?')) return
    if (decision === 'changes' && !note.trim()) return setErr('Write what the merchant must change.')
    setBusy(true)
    const { error } = await supabase.rpc('kyc_decide', {
      p_business: item.business_id,
      p_decision: decision,
      p_note: note.trim()
    })
    setBusy(false)
    if (error) return setErr(friendly(error.message))
    onDone()
  }

  return (
    <div className="rai-card">
      <h3>{item.business_name}</h3>
      <div className="row"><span>Business name (KYC 1)</span><span>{d.name || ''}</span></div>
      <div className="row"><span>Address</span><span>{d.address || ''}</span></div>
      <div className="row"><span>Hotline</span><span>{d.hotline || ''}</span></div>
      <div className="row"><span>Email</span><span>{d.email || ''}</span></div>
      <div className="row"><span>Social media</span><span>{item.social || ''}</span></div>
      <div className="row"><span>TIN (KYC 2)</span><span>{item.tin}</span></div>
      <div className="row"><span>CAC number</span><span>{item.cac_number}</span></div>
      <div className="row"><span>Submitted</span><span>{item.submitted_at ? ago(item.submitted_at) : ''}</span></div>
      {item.review_note && <p>Sent back with: {item.review_note}</p>}

      <div className="rai-row">
        <button type="button" className="small" disabled={!item.cac_path} onClick={() => view(item.cac_path)}>View CAC certificate</button>
        <button type="button" className="small" disabled={!item.tin_path} onClick={() => view(item.tin_path)}>View TIN certificate</button>
      </div>
      <p className="rai-lock">Documents open in a new tab through a link that expires after 60 seconds.</p>

      {item.status === 'review' && (
        <>
          <textarea
            placeholder="If something must change, write it here. The merchant will see this note."
            value={note}
            onChange={e => setNote(e.target.value)}
          />
          {err && <p className="auth-error">{err}</p>}
          <div className="rai-row">
            <button type="button" disabled={busy} onClick={() => decide('verified')}>Approve</button>
            <button type="button" className="small" disabled={busy} onClick={() => decide('changes')}>Send back</button>
          </div>
        </>
      )}
      {item.status !== 'review' && err && <p className="auth-error">{err}</p>}
    </div>
  )
}

// Support and Management: review merchants' KYC 3 submissions.
export default function KycReview() {
  const [tab, setTab] = useState('review')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  async function load() {
    setLoading(true)
    setErr('')
    const { data, error } = await supabase.rpc('kyc_queue', { p_status: tab })
    if (error) setErr(friendly(error.message))
    setItems(error ? [] : data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [tab])

  return (
    <div>
      <h3>KYC review</h3>
      <div className="auth-tabs">
        {[['review', 'Waiting'], ['changes', 'Sent back'], ['verified', 'Verified']].map(([key, label]) => (
          <button key={key} type="button" className={tab === key ? 'tab on' : 'tab'} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {loading && <p>Loading...</p>}
      {err && <p className="auth-error">{err}</p>}
      {!loading && !err && items.length === 0 && <p>Nothing here.</p>}
      {items.map(item => (
        <Submission key={item.business_id} item={item} onDone={load} />
      ))}
    </div>
  )
}
