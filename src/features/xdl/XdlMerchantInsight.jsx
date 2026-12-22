import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Math.round(Number(n) || 0).toLocaleString('en-NG')

function daysSince(iso) {
  if (!iso) return null
  const t = new Date(iso).getTime()
  return isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000)
}

// Merchant figures for Winfieldtec: who is selling, how much stock they hold, and who should get a printer first.
export default function XdlMerchantInsight() {
  const [days, setDays] = useState(30)
  const [r, setR] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    setErr('')
    setR(null)
    xdl('xdl_merchant_insight', { p_days: days }).then(setR).catch(e => setErr(e.message))
  }, [days])

  if (err) return <p className="auth-error">{err}</p>
  if (!r) return <p>Loading...</p>

  const sum = k => r.merchants.reduce((s, m) => s + Number(m[k] || 0), 0)
  const fees14 = r.daily.reduce((s, d) => s + Number(d.fees || 0), 0)
  const idle = r.merchants.filter(m => {
    const n = daysSince(m.last_receipt)
    return n !== null && n >= 29
  })
  const neverIssued = r.merchants.filter(m => !m.last_receipt)

  const Card = ({ title, value, note }) => (
    <div className="rai-card"><b>{title}</b><div style={{ fontSize: 24 }}>{value}</div><div>{note}</div></div>
  )

  return (
    <div>
      <div className="rai-row">
        {[7, 30, 90].map(d => (
          <button key={d} type="button" className={days === d ? '' : 'small'} onClick={() => setDays(d)}>{d} days</button>
        ))}
      </div>
      <p className="rai-lock">
        Summary figures only, from shops that have synced. Open to Finance, Management and the CEO, and every viewing is
        logged. The merchant terms must say Winfieldtec sees these totals.
      </p>

      <Card title="Merchants" value={r.merchants.length} note={`${neverIssued.length} have not issued a receipt yet`} />
      <Card title="Stock held (at cost)" value={naira(sum('stock_cost'))} note={`At selling prices: ${naira(sum('stock_retail'))}`} />
      <Card title={`Sales in ${r.days} days`} value={naira(sum('sales_amount'))} note={`${sum('sales')} sales · ${sum('receipts')} receipts`} />
      <Card title="Receipt fees, last 14 days" value={naira(fees14)} note="What Winfieldtec earned from receipts" />

      <h3>Who should get a printer first</h3>
      <p>Sorted by receipts per day, then by stock value.</p>
      {r.merchants.length === 0 && <p>No merchants yet.</p>}
      {r.merchants.map(m => (
        <div key={m.business_id} className="rai-card">
          <b>{m.name}</b>
          <div>{m.receipts_per_day} receipts a day · {m.sales} sales · {naira(m.sales_amount)}</div>
          <div>Stock: {naira(m.stock_cost)} at cost · {naira(m.stock_retail)} at selling prices · {m.products} products</div>
          <div>Wallet: {naira(m.wallet)} · last receipt: {m.last_receipt ? new Date(m.last_receipt).toLocaleDateString('en-GB') : 'none yet'}</div>
        </div>
      ))}

      <h3>No receipt for 29 days or more ({idle.length})</h3>
      {idle.length === 0 && <p>Nobody is past the limit.</p>}
      {idle.map(m => (
        <div key={m.business_id} className="row">
          <span><b>{m.name}</b><div>Last receipt {daysSince(m.last_receipt)} days ago</div></span>
          <span className="pill bad">Retrieve printer</span>
        </div>
      ))}

      <h3>Day by day (last {Math.min(r.days, 14)} days)</h3>
      {r.daily.slice().reverse().map(d => (
        <div key={d.day} className="row">
          <span>{d.day}</span>
          <span>{d.sales} sales · {naira(d.sales_amount)} · {d.receipts} receipts · fees {naira(d.fees)}</span>
        </div>
      ))}
    </div>
  )
}
