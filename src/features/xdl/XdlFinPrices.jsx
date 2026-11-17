import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')

// The same product across merchants, matched by name: who pays least, who pays most.
// Use it to recommend a cheaper supplier to the merchants paying more.
export default function XdlFinPrices() {
  const [data, setData] = useState({ coverage: { products: 0, with_cost: 0, with_price: 0 }, rows: [] })
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState('')
  const [detail, setDetail] = useState([])

  async function load(search = q) {
    setErr('')
    try { setData(await xdl('xdl_fin_prices', { p_q: search })) } catch (e) { setErr(e.message) }
  }
  async function show(key) {
    if (open === key) { setOpen(''); return }
    setOpen(key); setDetail([])
    try { setDetail(await xdl('xdl_fin_price_detail', { p_key: key }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load('') }, [])

  const c = data.coverage
  return (
    <div>
      <p className="rai-lock">
        {c.products} products across merchants, {c.with_cost} with a buying price, {c.with_price} with a selling price.
        Products are matched by name, brand and base unit, and compared per base unit. Only products sold by two or more merchants appear below.
      </p>
      {c.products > 0 && c.with_cost === 0 && (
        <p className="auth-error">No buying prices were found in the product records. Run 018_xdl_finance_fields.sql in Supabase first.</p>
      )}
      {err && <p className="auth-error">{err}</p>}
      <input placeholder="Search a product" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && load(q)} />
      <button type="button" className="small" onClick={() => load(q)}>Search</button>

      {data.rows.length === 0 && !err && <p>No product is bought by two or more merchants yet.</p>}
      {data.rows.map(r => (
        <div key={r.key} className="rai-card">
          <div onClick={() => show(r.key)} style={{ cursor: 'pointer' }}>
            <b>{r.name}</b>{r.brand ? ` · ${r.brand}` : ''} <span className={'pill ' + (r.spread_pct >= 20 ? 'bad' : 'warn')}>{r.spread_pct}% spread</span>
            <div>{r.merchants} merchants · buying per {r.unit || 'unit'}: {naira(r.min_cost)} to {naira(r.max_cost)} (middle {naira(r.median_cost)})</div>
            <div>Cheapest: {r.cheapest_merchant}{r.cheapest_supplier ? ` from ${r.cheapest_supplier}` : ''}</div>
          </div>
          {open === r.key && (
            <div>
              {detail.map((d, i) => (
                <div key={i} className="row">
                  <span>{d.merchant} · buys {naira(d.cost)}{d.price ? ` · sells ${naira(d.price)}` : ''}{d.margin_pct != null ? ` · margin ${d.margin_pct}%` : ''}{d.supplier ? ` · ${d.supplier}` : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
