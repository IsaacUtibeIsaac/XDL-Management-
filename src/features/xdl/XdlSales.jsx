
import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import { naira, Progress } from './xdlUtils.jsx'

// Sales teams: progress against monthly targets, assigning accounts, setting targets.
// Management sees every sales team. A supervisor sees only the people under them.
export default function XdlSales({ me }) {
  const [report, setReport] = useState([])
  const [assigned, setAssigned] = useState([])
  const [free, setFree] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const canAssign = me.level === 'Management' || me.rank === 'Supervisor' || me.rank === 'GroupSupervisor'

  const [as, setAs] = useState({ business: '', email: '', opened: '' })
  const [tg, setTg] = useState({ email: '', accounts: '', funded: '' })

  async function load() {
    setErr('')
    try {
      setReport(await xdl('xdl_marketer_report') || [])
      setAssigned(await xdl('xdl_assignments_list') || [])
      if (canAssign) setFree(await xdl('xdl_unassigned_businesses') || [])
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function run(fn, args, done) {
    setMsg('')
    try { await xdl(fn, args); setMsg(done); await load(); return true }
    catch (e) { setMsg(e.message); return false }
  }

  const people = report.filter(r => r.active)

  return (
    <div>
      <h3>Sales teams, this month</h3>
      {err && <p className="auth-error">{err}</p>}
      {!err && report.length === 0 && <p>No sales staff yet. Invite them under Staff.</p>}
      {report.map(r => (
        <div key={r.email} className="rai-card">
          <b>{r.name || r.email}</b> {!r.active && <span className="pill bad">Restricted</span>}
          <div>{r.email}</div>
          <Progress label="Accounts opened this month" done={r.opened_month} target={r.target_accounts} />
          <Progress label="Of those, funded" done={r.funded_month} target={r.target_funded} />
          <div>Portfolio: {r.accounts} accounts · {r.active_accounts} active · {r.funded_accounts} funded</div>
          <div>Total wallet balance under this name: <b>{naira(r.balance)}</b></div>
        </div>
      ))}

      {canAssign && (
        <div className="rai-card">
          <h3>Assign an account</h3>
          <select value={as.business} onChange={e => setAs({ ...as, business: e.target.value })}>
            <option value="">Choose a business (not yet assigned)</option>
            {free.map(b => <option key={b.biz_id} value={b.biz_id}>{b.biz_name}</option>)}
          </select>
          <select value={as.email} onChange={e => setAs({ ...as, email: e.target.value })}>
            <option value="">Choose a person</option>
            {people.map(m => <option key={m.email} value={m.email}>{m.name || m.email}</option>)}
          </select>
          <label>Account opened on (leave empty for today)
            <input type="date" value={as.opened} onChange={e => setAs({ ...as, opened: e.target.value })} />
          </label>
          <button type="button" onClick={async () => {
            if (!as.business || !as.email) { setMsg('Choose a business and a person.'); return }
            const args = { p_business: as.business, p_email: as.email }
            if (as.opened) args.p_opened = as.opened
            if (await run('xdl_assign', args, 'Assigned. Recorded in the activity log.')) setAs({ business: '', email: '', opened: '' })
          }}>Assign</button>
          {assigned.map(a => (
            <div key={a.business_id} className="row">
              <span>{a.biz_name || a.business_id} · {a.stage} · {a.marketer_email}</span>
              <button type="button" className="small"
                onClick={() => window.confirm('Remove this assignment?') && run('xdl_unassign', { p_business: a.business_id }, 'Removed.')}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {canAssign && (
        <div className="rai-card">
          <h3>Set this month's target</h3>
          <select value={tg.email} onChange={e => setTg({ ...tg, email: e.target.value })}>
            <option value="">Choose a person</option>
            {people.map(m => <option key={m.email} value={m.email}>{m.name || m.email}</option>)}
          </select>
          <input type="number" placeholder="Accounts to open" value={tg.accounts} onChange={e => setTg({ ...tg, accounts: e.target.value })} />
          <input type="number" placeholder="Of those, accounts funded" value={tg.funded} onChange={e => setTg({ ...tg, funded: e.target.value })} />
          <button type="button" onClick={async () => {
            if (!tg.email) { setMsg('Choose a person.'); return }
            await run('xdl_set_target', { p_email: tg.email, p_accounts: Number(tg.accounts) || 0, p_funded: Number(tg.funded) || 0 }, 'Target saved.')
          }}>Save target</button>
        </div>
      )}

      {msg && <p className="rai-lock">{msg}</p>}
      <button type="button" className="small" onClick={load}>Refresh</button>
    </div>
  )
}
