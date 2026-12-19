import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

// The library desk: review new photos, and keep the live library correct.
export default function XdlLibrary() {
  const [tab, setTab] = useState('review')
  return (
    <div>
      <h3>Library</h3>
      <div className="rai-row">
        <button type="button" className={tab === 'review' ? '' : 'small'} onClick={() => setTab('review')}>To review</button>
        <button type="button" className={tab === 'live' ? '' : 'small'} onClick={() => setTab('live')}>Live library</button>
      </div>
      {tab === 'review' ? <ReviewQueue /> : <LiveLibrary />}
    </div>
  )
}

function ReviewQueue() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')

  function load() {
    setErr('')
    xdl('library_queue', { p_limit: 20 }).then(setData).catch(e => setErr(e.message))
  }
  useEffect(() => { load() }, [])

  return (
    <div>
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

function LiveLibrary() {
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')

  function load(search, offset = 0) {
    setErr('')
    xdl('library_list', { p_q: search, p_limit: 20, p_offset: offset })
      .then(r => setData(d => (offset && d ? { total: r.total, rows: [...d.rows, ...r.rows] } : r)))
      .catch(e => setErr(e.message))
  }
  useEffect(() => { load('') }, [])

  return (
    <div>
      <p className="rai-lock">
        Fix a wrong barcode or name, or take an item down. Every change needs a reason and is recorded in the activity log.
        Shops that already added the product keep their own copy.
      </p>
      <input
        placeholder="Search name, brand or barcode"
        value={q}
        onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') load(q) }}
      />
      <button type="button" className="small" onClick={() => load(q)}>Search</button>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      {!data && !err && <p>Loading...</p>}
      {data && (
        <>
          <p>{data.total} live items</p>
          {data.rows.map(p => (
            <Row
              key={p.id}
              p={p}
              onChanged={() => load(q)}
              onMsg={m => { setErr(''); setMsg(m) }}
              onError={e => { setMsg(''); setErr(e) }}
            />
          ))}
          {data.rows.length < data.total && (
            <button type="button" onClick={() => load(q, data.rows.length)}>Show more</button>
          )}
        </>
      )}
    </div>
  )
}

function Row({ p, onChanged, onMsg, onError }) {
  const [mode, setMode] = useState('')
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState({
    name: p.name, brand: p.brand, category: p.category, barcode: p.barcode, base_unit: p.base_unit, reason: ''
  })
  const set = k => e => setF({ ...f, [k]: e.target.value })

  async function save() {
    setBusy(true)
    try {
      await xdl('library_edit', {
        p_id: p.id, p_name: f.name, p_brand: f.brand, p_category: f.category,
        p_barcode: f.barcode, p_base_unit: f.base_unit, p_reason: f.reason
      })
      onMsg('Saved. The change is in the activity log.')
      setMode('')
      onChanged()
    } catch (e) {
      onError(e.message)
    }
    setBusy(false)
  }

  async function remove() {
    setBusy(true)
    try {
      await xdl('library_remove', { p_id: p.id, p_reason: f.reason })
      onMsg('Removed from the library.')
      onChanged()
    } catch (e) {
      onError(e.message)
    }
    setBusy(false)
  }

  return (
    <div className="rai-card">
      <div className="row">
        <img src={p.thumb} alt={p.name} width="64" height="64" style={{ objectFit: 'cover', borderRadius: 6 }} />
        <span>
          <b>{p.name}</b>{p.brand ? ` · ${p.brand}` : ''}{p.category ? ` · ${p.category}` : ''}
          <div>Barcode: {p.barcode || 'none'} · {p.credit}</div>
        </span>
      </div>
      {mode === '' && (
        <div className="rai-row">
          <button type="button" className="small" onClick={() => setMode('edit')}>Edit</button>
          <button type="button" className="small" onClick={() => setMode('remove')}>Remove</button>
        </div>
      )}
      {mode === 'edit' && (
        <>
          <input placeholder="Name" value={f.name} onChange={set('name')} />
          <input placeholder="Brand" value={f.brand} onChange={set('brand')} />
          <input placeholder="Category" value={f.category} onChange={set('category')} />
          <input placeholder="Barcode" value={f.barcode} onChange={set('barcode')} />
          <input placeholder="Base unit (piece, cup)" value={f.base_unit} onChange={set('base_unit')} />
          <input placeholder="Reason for the change (needed)" value={f.reason} onChange={set('reason')} />
          <div className="rai-row">
            <button type="button" disabled={busy} onClick={save}>Save change</button>
            <button type="button" className="small" onClick={() => setMode('')}>Cancel</button>
          </div>
        </>
      )}
      {mode === 'remove' && (
        <>
          <input placeholder="Reason for removing (needed)" value={f.reason} onChange={set('reason')} />
          <div className="rai-row">
            <button type="button" disabled={busy} onClick={remove}>Remove from library</button>
            <button type="button" className="small" onClick={() => setMode('')}>Cancel</button>
          </div>
        </>
      )}
    </div>
  )
}
