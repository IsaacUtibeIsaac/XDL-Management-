import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const RANK = { Agent: 'Agent', Supervisor: 'Supervisor', GroupSupervisor: 'Group Supervisor' }
const CAN_INVITE = {
  Management: ['GroupSupervisor', 'Supervisor', 'Agent'],
  GroupSupervisor: ['Supervisor', 'Agent'],
  Supervisor: ['Agent']
}
const tone = s => (s === 'active' ? 'ok' : s === 'invited' ? 'warn' : 'bad')
const STATUS = { active: 'Active', invited: 'Invited', restricted: 'Restricted', terminated: 'Appointment ended' }

// Invite staff, restrict or end access (always with a reason), and see your team. No limit on numbers.
export default function XdlStaff({ me }) {
  const isMgmt = me.level === 'Management'
  const ranks = CAN_INVITE[me.rank] || []

  const [depts, setDepts] = useState([])
  const [list, setList] = useState({ total: 0, rows: [] })
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [bosses, setBosses] = useState([])
  const [code, setCode] = useState(null)
  const [moving, setMoving] = useState(null)
  const [moveOpts, setMoveOpts] = useState([])
  const [moveTo, setMoveTo] = useState('')
  const [dept, setDept] = useState({ name: '', kind: 'sales' })
  const [inv, setInv] = useState({
    email: '', name: '', department: me.department_id || '',
    rank: ranks.length ? ranks[ranks.length - 1] : 'Agent', boss: ''
  })

  async function loadDepts() {
    try { setDepts(await xdl('xdl_departments_list') || []) } catch (e) { setErr(e.message) }
  }
  async function loadList(search = q) {
    setErr('')
    try { setList(await xdl('xdl_staff_list', { p_q: search, p_limit: 50, p_offset: 0 }) || { total: 0, rows: [] }) }
    catch (e) { setErr(e.message) }
  }
  async function more() {
    try {
      const r = await xdl('xdl_staff_list', { p_q: q, p_limit: 50, p_offset: list.rows.length })
      setList({ total: r.total, rows: [...list.rows, ...r.rows] })
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { loadDepts(); loadList('') }, [])

  // Who can they report to? Agents report to a Supervisor, Supervisors to a Group Supervisor.
  useEffect(() => {
    setBosses([])
    if (!inv.department || inv.rank === 'GroupSupervisor') return
    xdl('xdl_bosses', { p_department: inv.department, p_rank: inv.rank })
      .then(b => {
        setBosses(b || [])
        setInv(i => ({ ...i, boss: (b || []).length === 1 ? b[0].email : (b || []).some(x => x.email === i.boss) ? i.boss : '' }))
      })
      .catch(() => {})
  }, [inv.department, inv.rank])

  async function run(fn, args, done) {
    setMsg('')
    try { await xdl(fn, args); setMsg(done); await loadList(); await loadDepts(); return true }
    catch (e) { setMsg(e.message); return false }
  }

  async function invite() {
    setMsg('')
    setCode(null)
    if (!inv.email.trim()) { setMsg('Enter their email.'); return }
    if (!inv.department) { setMsg('Choose a department.'); return }
    if (inv.rank !== 'GroupSupervisor' && !inv.boss) { setMsg('Choose who they report to.'); return }
    try {
      const c = await xdl('xdl_invite', {
        p_email: inv.email, p_name: inv.name, p_department: inv.department,
        p_rank: inv.rank, p_reports_to: inv.rank === 'GroupSupervisor' ? null : inv.boss
      })
      setCode({ email: inv.email.trim().toLowerCase(), code: c })
      setInv({ ...inv, email: '', name: '' })
      await loadList()
    } catch (e) { setMsg(e.message) }
  }

  function changeStatus(row, status, label) {
    const needs = status !== 'active'
    const reason = needs ? window.prompt(`Reason for ${label} (recorded in the activity log):`) : ''
    if (needs && (reason === null || !reason.trim())) return
    run('xdl_set_status', { p_email: row.email, p_status: status, p_reason: reason || '' }, 'Done. Recorded in the activity log.')
  }

  async function startMove(row) {
    setMoving(row.email)
    setMoveTo('')
    try { setMoveOpts(await xdl('xdl_bosses', { p_department: row.department_id, p_rank: row.rank }) || []) } catch { setMoveOpts([]) }
  }

  return (
    <div>
      <h3>Staff and access</h3>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      {ranks.length > 0 && (
        <div className="rai-card">
          <h3>Invite someone</h3>
          <input placeholder="Email address" value={inv.email} onChange={e => setInv({ ...inv, email: e.target.value })} />
          <input placeholder="Name" value={inv.name} onChange={e => setInv({ ...inv, name: e.target.value })} />
          <select value={inv.department} disabled={!isMgmt && !!me.department_id}
            onChange={e => setInv({ ...inv, department: e.target.value })}>
            <option value="">Choose a department</option>
            {depts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={inv.rank} onChange={e => setInv({ ...inv, rank: e.target.value, boss: '' })}>
            {ranks.map(r => <option key={r} value={r}>{RANK[r]}</option>)}
          </select>
          {inv.rank !== 'GroupSupervisor' && (
            <select value={inv.boss} onChange={e => setInv({ ...inv, boss: e.target.value })}>
              <option value="">Reports to (choose)</option>
              {bosses.map(b => <option key={b.email} value={b.email}>{b.name || b.email}</option>)}
            </select>
          )}
          <button type="button" onClick={invite}>Create invite</button>
          {code && (
            <div className="rai-card">
              <b>Invite code for {code.email}</b>
              <div style={{ fontSize: 24, letterSpacing: 4, margin: '6px 0' }}>{code.code}</div>
              <p className="rai-lock">
                Send this code to them privately. They open this app, tap "I have an invite", create an account with
                that same email, and enter the code. It works for 7 days.
              </p>
            </div>
          )}
        </div>
      )}

      {isMgmt && (
        <div className="rai-card">
          <h3>Departments</h3>
          {depts.map(d => <div key={d.id} className="row"><span>{d.name} · works like {d.kind === 'sales' ? 'Sales' : d.kind === 'legal' ? 'Legal' : 'Support'}</span><span>{d.staff} active</span></div>)}
          <input placeholder="New department name" value={dept.name} onChange={e => setDept({ ...dept, name: e.target.value })} />
          <select value={dept.kind} onChange={e => setDept({ ...dept, kind: e.target.value })}>
            <option value="sales">Works like Sales (accounts and targets)</option>
            <option value="support">Works like Support (customer accounts, issues, documents)</option>
            <option value="legal">Works like Legal (legal documents)</option>
          </select>
          <button type="button" onClick={async () => { if (await run('xdl_department_save', { p_name: dept.name, p_kind: dept.kind }, 'Department saved.')) setDept({ name: '', kind: 'sales' }) }}>
            Save department
          </button>
        </div>
      )}

      <h3>{isMgmt ? 'All staff' : 'My team'} ({list.total})</h3>
      <input placeholder="Search by name or email" value={q} onChange={e => setQ(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && loadList(q)} />
      <button type="button" className="small" onClick={() => loadList(q)}>Search</button>
      {list.rows.length === 0 && !err && <p>No staff yet.</p>}
      {list.rows.map(r => (
        <div key={r.email} className="rai-card">
          <b>{r.name || r.email}</b> <span className={'pill ' + tone(r.status)}>{STATUS[r.status] || r.status}</span>
          <div>{r.email}</div>
          <div>{RANK[r.rank] || r.rank} · {r.department || 'No department'}{r.reports_to ? ` · reports to ${r.reports_to}` : ' · reports to Management'}</div>
          {r.accounts > 0 && <div>{r.accounts} accounts</div>}
          {r.status_reason && <div>Reason: {r.status_reason}{r.status_changed_by ? ` (by ${r.status_changed_by})` : ''}</div>}
          {r.status === 'invited' && r.invite_code && <div>Invite code: <b>{r.invite_code}</b></div>}
          <div className="rai-row">
            {r.status === 'invited' && <button type="button" className="small" onClick={() => changeStatus(r, 'terminated', 'cancelling this invite')}>Cancel invite</button>}
            {r.status === 'active' && <button type="button" className="small" onClick={() => changeStatus(r, 'restricted', 'restricting access')}>Restrict access</button>}
            {r.status === 'active' && isMgmt && <button type="button" className="small" onClick={() => changeStatus(r, 'terminated', 'ending this appointment')}>End appointment</button>}
            {r.status === 'restricted' && <button type="button" className="small" onClick={() => changeStatus(r, 'active', 'restoring access')}>Restore access</button>}
            {r.status === 'terminated' && isMgmt && <button type="button" className="small" onClick={() => changeStatus(r, 'active', 'restoring access')}>Restore</button>}
            {isMgmt && r.rank !== 'GroupSupervisor' && r.status !== 'invited' && <button type="button" className="small" onClick={() => startMove(r)}>Change who they report to</button>}
          </div>
          {moving === r.email && (
            <div>
              <select value={moveTo} onChange={e => setMoveTo(e.target.value)}>
                <option value="">Choose a person</option>
                {moveOpts.map(b => <option key={b.email} value={b.email}>{b.name || b.email}</option>)}
              </select>
              <button type="button" className="small" onClick={async () => {
                if (!moveTo) return
                if (await run('xdl_set_reports_to', { p_email: r.email, p_boss: moveTo }, 'Moved. Recorded in the activity log.')) setMoving(null)
              }}>Save</button>
            </div>
          )}
        </div>
      ))}
      {list.rows.length < list.total && <button type="button" onClick={more}>Show more</button>}
    </div>
  )
}
