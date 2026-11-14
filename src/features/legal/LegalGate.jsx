import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase.js'

// Shows the published staff documents once, until the person accepts them.
// If nothing is published yet, or the lookup fails, it lets them straight through.
export default function LegalGate({ audience = 'staff', children }) {
  const [docs, setDocs] = useState(null)
  const [tab, setTab] = useState(0)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    let live = true
    supabase.rpc('legal_published', { p_audience: audience }).then(({ data, error }) => {
      if (live) setDocs(!error && Array.isArray(data) ? data : [])
    })
    return () => { live = false }
  }, [audience])

  if (docs === null) return <div className="screen">Loading...</div>
  const pending = docs.filter(d => !d.accepted)
  if (pending.length === 0) return children

  const doc = pending[Math.min(tab, pending.length - 1)]

  async function accept() {
    setBusy(true); setErr('')
    for (const d of pending) {
      const { error } = await supabase.rpc('legal_accept', { p_doc: d.id })
      if (error) { setErr(error.message); setBusy(false); return }
    }
    setDocs(docs.map(d => ({ ...d, accepted: true })))
    setBusy(false)
  }

  return (
    <div className="screen">
      <h2>Please read and accept</h2>
      {pending.length > 1 && (
        <div className="rai-row">
          {pending.map((d, i) => <button key={d.id} type="button" className={i === tab ? '' : 'small'} onClick={() => setTab(i)}>{d.title}</button>)}
        </div>
      )}
      <h3>{doc.title} <small>v{doc.version}</small></h3>
      <div className="rai-card" style={{ whiteSpace: 'pre-wrap', maxHeight: 420, overflow: 'auto' }}>{doc.body}</div>
      <label>
        <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} /> I have read and accept {pending.length > 1 ? 'these documents' : 'this document'}.
      </label>
      {err && <p className="auth-error">{err}</p>}
      <button type="button" className="big" disabled={!agreed || busy} onClick={accept}>{busy ? 'Saving...' : 'Accept and continue'}</button>
    </div>
  )
}
