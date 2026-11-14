
import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import { naira, ago, stageTone, Stat, Progress } from './xdlUtils.jsx'

// Marketer: own accounts only. Counts, stage and wallet balance. No revenue, customers or KYC details.
export default function XdlPortfolio() {
  const [rows, setRows] = useState([])
  const [target, setTarget] = useState(null)
  const [err, setErr] = useState('')

  async function load() {
    setErr('')
    try {
      setRows(await xdl('xdl_my_portfolio') || [])
      setTarget(await xdl('xdl_my_target'))
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  const funded = rows.filter(r => r.stage === 'Funded').length
  const active = rows.filter(r => r.stage !== 'Signed up').length
  const balance = rows.reduce((t, r) => t + Number(r.wallet || 0), 0)

  return (
    <div>
      <h3>My portfolio</h3>
      {err && <p className="auth-error">{err}</p>}
      {target && (
        <div className="rai-card">
          <b>This month</b>
          <Progress label="Accounts opened" done={target.opened} target={target.target_accounts} />
          <Progress label="Of those, funded" done={target.funded} target={target.target_funded} />
        </div>
      )}
      <div className="stats">
        <Stat label="My accounts" value={rows.length} />
        <Stat label="Active" value={active} />
        <Stat label="Funded" value={funded} />
        <Stat label="Total wallet balance" value={naira(balance)} />
      </div>
      {rows.length === 0 && !err && <p>No accounts have been assigned to you yet.</p>}
      {rows.map(r => (
        <div key={r.biz_id} className="row">
          <span>
            <b>{r.biz_name}</b> <span className={'pill ' + stageTone(r.stage)}>{r.stage}</span>
            <div>{r.owner_name || 'No owner name'} · {r.owner_email}</div>
            <div>Opened {r.opened_on} · {r.staff} staff · {r.sales_7d} sales in 7 days</div>
            <div>Last activity {ago(r.last_activity)}</div>
          </span>
          <b>{naira(r.wallet)}</b>
        </div>
      ))}
      <button type="button" className="small" onClick={load}>Refresh</button>
    </div>
  )
}
