import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import { RANK_NAME } from './XdlHr.jsx'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')
const PERIOD = { daily: 'a day', weekly: 'a week', monthly: 'a month' }
const RANKS = ['Agent', 'Supervisor', 'GroupSupervisor', 'DepartmentHead']
const FINANCE_SETTERS = ['Supervisor', 'GroupSupervisor', 'DepartmentHead']

// Finance sets the pay for every department and rank. One amount per department and rank.
// Management can see it but not change it.
export default function XdlPay({ me }) {
  const [rows, setRows] = useState([])
  const [depts, setDepts] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [f, setF] = useState({ department: '', rank: 'Agent', amount: '', period: 'monthly', note: '' })

  const canSet = !!me && (me.is_ceo || (me.finance_access && FINANCE_SETTERS.includes(me.rank)))

  async function load() {
    setErr('')
    try {
      setRows(await xdl('xdl_pay_list') || [])
      setDepts(await xdl('xdl_departments_list') || [])
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function save() {
    setErr(''); setMsg('')
    const mgmt = f.department === 'management'
    if (!f.department) { setErr('Choose a department, or Management staff.'); return }
    if (f.amount === '' || isNaN(Number(f.amount))) { setErr('Enter the amount.'); return }
    try {
      await xdl('xdl_pay_set', {
        p_department: mgmt ? null : f.department, p_rank: mgmt ? 'Management' : f.rank,
        p_amount: Number(f.amount), p_period: f.period, p_note: f.note
      })
      setMsg('Saved.')
      setF({ ...f, amount: '', note: '' })
      await load()
    } catch (e) { setErr(e.message) }
  }

  // What the current scale costs for the people already in post, as a rough monthly figure.
  const monthly = rows.reduce((sum, r) => {
    const m = r.period === 'daily' ? 26 : r.period === 'weekly' ? 4 : 1
    return sum + Number(r.amount) * m * r.headcount
  }, 0)

  return (
    <div>
      <h3>Staff pay structure</h3>
      <p className="rai-lock">
        Set by Finance (Supervisor and above) and the CEO. Management can view it. Every change is recorded in the
        activity log and the Finance audit trail. The estimate counts active staff against each scale (26 working days a month, 4 weeks).
      </p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      <p>Estimated payroll: <b>{naira(monthly)}</b> a month</p>

      {rows.length === 0 && !err && <p>No pay scales set yet.</p>}
      {rows.map(r => (
        <div key={r.id} className="rai-card">
          <b>{r.department}</b> · {RANK_NAME[r.rank] || r.rank}
          <div>{naira(r.amount)} {PERIOD[r.period]} · {r.headcount} in post</div>
          {r.note && <div>{r.note}</div>}
          {canSet && (
            <button type="button" className="small"
              onClick={() => setF({ department: r.department_id || 'management', rank: r.rank === 'Management' ? 'Agent' : r.rank, amount: String(r.amount), period: r.period, note: r.note })}>Change</button>
          )}
        </div>
      ))}

      {canSet && (
        <div className="rai-card">
          <h3>Set or change a scale</h3>
          <select value={f.department} onChange={e => setF({ ...f, department: e.target.value })}>
            <option value="">Choose a department</option>
            <option value="management">Management staff</option>
            {depts.filter(d => d.active !== false).map(d => (
              <option key={d.id} value={d.id}>{(d.parent_name ? d.parent_name + ' › ' : '') + d.name}</option>
            ))}
          </select>
          {f.department !== 'management' && (
            <select value={f.rank} onChange={e => setF({ ...f, rank: e.target.value })}>
              {RANKS.map(r => <option key={r} value={r}>{RANK_NAME[r]}</option>)}
            </select>
          )}
          <input inputMode="decimal" placeholder="Amount in naira" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} />
          <select value={f.period} onChange={e => setF({ ...f, period: e.target.value })}>
            {Object.entries(PERIOD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input placeholder="Note (optional): bonus, allowance, commission" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
          <button type="button" onClick={save}>Save pay scale</button>
        </div>
      )}
    </div>
  )
}
