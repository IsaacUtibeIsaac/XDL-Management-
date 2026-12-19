import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// The library desk: check each shared photo before it goes into the public library.
export default function XdlLibrary() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')

  function load() {
    setErr('')
    xdl('library_queue', { p_limit: 20 }).then(setData).catch(e => setErr(e.message))
  }
  useEffect(() => { load() }, [])

  return (
    <div>
      <h3>Library</h3>
      <p className="rai-lock">
        Approve a photo only if it is sharp, shows the whole front of the pack, has no people, shelves, price tags
        or watermarks, matches the name and barcode, and looks like the merchant took it. Nothing is public until you approve it.
      </p>
      {err && <p className="auth-error">{err}</p>}
      {!data && !err && <p>Loading...</p>}
      {data && (
        <>
          <p><b>{data.pending}</b> waiting for review{data.rows.length < data.pending ? ` (showing ${data.rows.length})` : ''}.</p>
          {data.rows.length === 0 && <p>Nothing to review right now.</p>}
          {data.rows.map(s => (
            <Card key={s.id} s={s} onDone={load} onError={setErr} />
          ))}
        </>
      )}
    </div>
  )
}

function Card({ s, onDone, onError }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function act(action, mergeInto) {
    if (action === 'reject' && reason.trim().length < 5) {
      onError('Give a reason of at least 5 characters to reject.')
      return
    }
    setBusy(true)
    try {
      await xdl('library_review', {
        p_id: s.id,
        p_action: action,
        p_reason: reason.trim(),
        p_merge_into: mergeInto || null
      })
      onDone()
    } catch (e) {
      onError(e.message)
      setBusy(false)
    }
  }

  return (
    <div className="rai-card">
      <img src={s.thumb} alt={s.name} style={{ width: 240, maxWidth: '100%', borderRadius: 8 }} />
      <div><b>{s.name}</b>{s.brand ? ` · ${s.brand}` : ''}{s.category ? ` · ${s.category}` : ''}</div>
      <div>Barcode: {s.barcode || 'none'}</div>
      <div>Units: {(s.units || []).map(u => `${u.name} (${u.size})`).join(' · ') || s.base_unit}</div>
      <div>From: {s.business}</div>
      {s.duplicate_of && (
        <p className="rai-lock">This looks like a product that is already in the library.</p>
      )}
      <input
        placeholder="Reason (needed to reject)"
        value={reason}
        onChange={e => setReason(e.target.value)}
      />
      <div className="rai-row">
        <button type="button" disabled={busy} onClick={() => act('approve')}>Approve</button>
        {s.duplicate_of && (
          <button type="button" className="small" disabled={busy} onClick={() => act('merge', s.duplicate_of)}>
            Same as existing
          </button>
        )}
        <button type="button" className="small" disabled={busy} onClick={() => act('reject')}>Reject</button>
      </div>
    </div>
  )
}
