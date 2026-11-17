import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')
const when = t => (t ? new Date(t).toLocaleDateString() : 'never')

// Merchant wallets: balances, last top-up and the entries behind each balance.
export default function XdlFinWallets() {
  const [data, setData] = useState({ total: 0, rows: [], all_balance: 0, all_funded: 0, all_merchants: 0 })
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const [entries, setEntries] = useState([])

  async function load(search = q) {
    setErr('')
    try { setData(await xdl('xdl_fin_wallets', { p_q: search, p_limit: 50, p_offset: 0 })) } catch (e) { setErr(e.message) }
  }
  async function more() {
    try {
      const r = await xdl('xdl_fin_wallets', { p_q: q, p_limit: 50, p_offset: data.rows.length })
      setData({ ...r, rows: [...data.rows, ...r.rows] })
    } catch (e) { setErr(e.message) }
  }
  async function show(id) {
    if (open === id) { setOpen(''); return }
    setOpen(id); setEntries([])
    try { setEntries(await xdl('xdl_fin_wallet_entries', { p_business: id, p_limit: 50 }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load('') }, [])

  return (
    <div>
      <div className="rai-card">
        <b>{naira(data.all_balance)}</b> held in merchant wallets
        <div>{data.all_funded} of {data.all_merchants} merchants have funded their wallet</div>
      </div>
      {err && <p className="auth-error">{err}</p>}
      <input placeholder="Search by business or owner" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && load(q)} />
      <button type="button" className="small" onClick={() => load(q)}>Search</button>

      {data.rows.map(r => (
        <div key={r.biz_id} className="rai-card">
          <div onClick={() => show(r.biz_id)} style={{ cursor: 'pointer' }}>
            <b>{r.biz_name}</b> <span className={'pill ' + (r.funded ? 'ok' : 'warn')}>{r.stage}</span>
            <div>{naira(r.wallet)} · last top-up {when(r.last_topup)}</div>
          </div>
          {open === r.biz_id && (
            <div>
              {entries.length === 0 && <p className="rai-lock">No wallet entries yet.</p>}
              {entries.map(e => (
                <div key={e.id} className="row">
                  <span>{new Date(e.created_at).toLocaleDateString()} · {e.kind} · {naira(e.amount)}{e.ref ? ` · ref ${e.ref}` : ''}{e.note ? ` · ${e.note}` : ''}{e.by_name ? ` · ${e.by_name}` : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {data.rows.length < data.total && <button type="button" onClick={more}>Show more</button>}
      <p className="rai-lock">Crediting a wallet and confirming settlement come next, once the wallet posting rules are checked.</p>
    </div>
  )
}
