import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')

// Monthly portfolio: every merchant's sales for the month against the month before, with subscription and discount.
// A month is weak when sales fell 30% or more, and thin when the gross margin is under 10%. Supervisors and above set subscriptions and propose discounts.
export default function XdlFinPortfolio() {
  const [monthInput, setMonthInput] = useState('')
  const [data, setData] = useState({ month: null, coverage: { sales: 0, with_amount: 0 }, rows: [] })
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [onlyWeak, setOnlyWeak] = useState(false)
  const [edit, setEdit] = useState(null) // { id, mode: 'sub' | 'discount' }
  const [sub, setSub] = useState({ plan: '', fee: '', status: 'active' })
  const [disc, setDisc] = useState({ percent: '', reason: '' })

  async function load(m = monthInput) {
    setErr('')
    try { setData(await xdl('xdl_fin_portfolio', { p_month: m ? m + '-01' : null, p_drop: 30 })) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load('') }, [])

  async function saveSub(r) {
    setErr(''); setMsg('')
    try {
      await xdl('xdl_fin_sub_set', { p_business: r.biz_id, p_plan: sub.plan, p_fee: Number(sub.fee), p_status: sub.status })
      setMsg('Subscription saved and written to the audit trail.')
      setEdit(null); await load()
    } catch (e) { setErr(e.message) }
  }
  async function propose(r) {
    setErr(''); setMsg('')
    try {
      await xdl('xdl_fin_discount_propose', { p_business: r.biz_id, p_month: data.month, p_percent: Number(disc.percent), p_reason: disc.reason })
      setMsg('Discount proposed. Someone more senior must decide it under Discounts.')
      setEdit(null); setDisc({ percent: '', reason: '' }); await load()
    } catch (e) { setErr(e.message) }
  }

  const monthLabel = data.month ? new Date(data.month + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : ''
  const rows = onlyWeak ? data.rows.filter(r => r.weak || r.thin) : data.rows
  const c = data.coverage

  return (
    <div>
      <div className="rai-row">
        <input type="month" value={monthInput} onChange={e => { setMonthInput(e.target.value); load(e.target.value) }} />
        <button type="button" className={onlyWeak ? '' : 'small'} onClick={() => setOnlyWeak(!onlyWeak)}>Needs attention only</button>
      </div>
      <p className="rai-lock">
        {monthLabel}. {c.sales} sales records, {c.with_amount} with an amount. Sales are placed in a month by their own date.
      </p>
      {c.sales > 0 && c.with_amount === 0 && (
        <p className="auth-error">No sale amounts were found in the sales records. Run 018_xdl_finance_fields.sql in Supabase first.</p>
      )}
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {rows.map(r => (
        <div key={r.biz_id} className="rai-card">
          <b>{r.biz_name}</b> {r.weak && <span className="pill bad">Weak month</span>} {r.thin && <span className="pill bad">Thin margin</span>} <span className="pill warn">{r.stage}</span>
          <div>{naira(r.total)} from {r.sales_count} sales{r.change_pct != null ? ` · ${r.change_pct > 0 ? '+' : ''}${r.change_pct}% on last month (${naira(r.prev_total)})` : ' · no sales last month'}</div>
          <div>{r.margin_pct != null ? `Gross margin ${r.margin_pct}%` : 'Margin unknown (older sales have no cost recorded)'}</div>
          <div>Wallet {naira(r.wallet)} · {r.plan ? `${r.plan} ${naira(r.monthly_fee)} (${r.sub_status})` : 'no subscription set'}
            {r.discount_pct ? ` · discount ${r.discount_pct}% (${r.discount_status})` : ''}</div>
          <div className="rai-row">
            <button type="button" className="small" onClick={() => { setEdit({ id: r.biz_id, mode: 'sub' }); setSub({ plan: r.plan || '', fee: r.monthly_fee != null ? String(r.monthly_fee) : '', status: r.sub_status || 'active' }) }}>Subscription</button>
            {!r.discount_pct && <button type="button" className="small" onClick={() => { setEdit({ id: r.biz_id, mode: 'discount' }); setDisc({ percent: '', reason: '' }) }}>Propose discount</button>}
          </div>
          {edit && edit.id === r.biz_id && edit.mode === 'sub' && (
            <div className="rai-card">
              <input placeholder="Plan name" value={sub.plan} onChange={e => setSub({ ...sub, plan: e.target.value })} />
              <input inputMode="decimal" placeholder="Monthly fee in naira" value={sub.fee} onChange={e => setSub({ ...sub, fee: e.target.value })} />
              <select value={sub.status} onChange={e => setSub({ ...sub, status: e.target.value })}>
                <option value="active">Active</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option>
              </select>
              <button type="button" onClick={() => saveSub(r)}>Save</button>
              <button type="button" className="small" onClick={() => setEdit(null)}>Cancel</button>
            </div>
          )}
          {edit && edit.id === r.biz_id && edit.mode === 'discount' && (
            <div className="rai-card">
              <input inputMode="decimal" placeholder={`Discount percent for ${monthLabel}`} value={disc.percent} onChange={e => setDisc({ ...disc, percent: e.target.value })} />
              <textarea rows={3} placeholder="Reason: weak month, struggling to break even, and so on" value={disc.reason} onChange={e => setDisc({ ...disc, reason: e.target.value })} />
              <button type="button" onClick={() => propose(r)}>Propose</button>
              <button type="button" className="small" onClick={() => setEdit(null)}>Cancel</button>
            </div>
          )}
        </div>
      ))}
      {rows.length === 0 && !err && <p>{onlyWeak ? 'No weak or thin months.' : 'No merchants yet.'}</p>}
    </div>
  )
}
