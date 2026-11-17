import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

export const RANK_NAME = {
  Agent: 'Agent',
  Supervisor: 'Supervisor',
  GroupSupervisor: 'Group Supervisor',
  DepartmentHead: 'Department Head'
}
const HIRE_RANKS = ['DepartmentHead', 'GroupSupervisor', 'Supervisor', 'Agent']
const STATUS = { active: 'Active', invited: 'Invited', restricted: 'Restricted', terminated: 'Appointment ended' }
const tone = s => (s === 'active' ? 'ok' : s === 'invited' ? 'warn' : 'bad')

// Human Resources: the only team that hires, ends appointments and reassigns staff.
// The CEO appoints Management staff (Appointments tab). Nobody else hires.
export default function XdlHr({ me }) {
  const [tab, setTab] = useState('hire')
  const [depts, setDepts] = useState([])
  const [list, setList] = useState({ total: 0, rows: [] })
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [code, setCode] = useState(null)
  const [moves, setMoves] = useState([])

  const [inv, setInv] = useState({ email: '', name: '', department: '', rank: 'Agent', boss: '' })
  const [bosses, setBosses] = useState([])

  const [mv, setMv] = useState(null) // the person being reassigned
  const [mvForm, setMvForm] = useState({ department: '', rank: 'Agent', boss: '', note: '' })
  const [mvBosses, setMvBosses] = useState([])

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
  async function loadMoves() {
    try { setMoves(await xdl('xdl_hr_move_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { loadDepts(); loadList(''); loadMoves() }, [])

  // Who can the new person report to? A Department Head reports to Management, so no choice is needed.
  function loadBosses(department, rank, set, pick) {
    set([])
    if (!department || rank === 'DepartmentHead') return
    xdl('xdl_hr_bosses', { p_department: department, p_rank: rank })
      .then(b => {
        set(b || [])
        if ((b || []).length === 1) pick(b[0].email)
      })
      .catch(() => {})
  }
  useEffect(() => {
    loadBosses(inv.department, inv.rank, setBosses, email => setInv(i => ({ ...i, boss: email })))
  }, [inv.department, inv.rank])
  useEffect(() => {
    if (!mv) return
    loadBosses(mvForm.department, mvForm.rank, setMvBosses, email => setMvForm(f => ({ ...f, boss: email })))
  }, [mv && mv.email, mvForm.department, mvForm.rank])

  async function hire() {
    setMsg(''); setErr(''); setCode(null)
    if (!inv.email.trim()) { setErr('Enter their email.'); return }
    if (!inv.department) { setErr('Choose a department.'); return }
    if ((inv.rank === 'Agent' || inv.rank === 'Supervisor') && !inv.boss) { setErr('Choose who they report to.'); return }
    try {
      const c = await xdl('xdl_hr_invite', {
        p_email: inv.email, p_name: inv.name, p_department: inv.department,
        p_rank: inv.rank, p_reports_to: inv.rank === 'DepartmentHead' ? null : (inv.boss || null)
      })
      setCode({ email: inv.email.trim().toLowerCase(), code: c })
      setInv({ ...inv, email: '', name: '' })
      await loadList()
    } catch (e) { setErr(e.message) }
  }

  async function end(row) {
    const reason = window.prompt(`Reason for ending ${row.name || row.email}'s appointment (recorded in the activity log):`)
    if (reason === null || !reason.trim()) return
    setMsg(''); setErr('')
    try {
      await xdl('xdl_hr_end', { p_email: row.email, p_reason: reason })
      setMsg('Done. Recorded in the activity log.')
      await loadList()
    } catch (e) { setErr(e.message) }
  }

  function startMove(row) {
    setMv(row)
    setMvForm({ department: row.department_id || '', rank: row.rank, boss: '', note: '' })
  }

  async function reassign() {
    setMsg(''); setErr('')
    if (!mvForm.department) { setErr('Choose the new department.'); return }
    if ((mvForm.rank === 'Agent' || mvForm.rank === 'Supervisor') && !mvForm.boss) { setErr('Choose who they will report to.'); return }
    if (mvForm.note.trim().length < 20) { setErr('Write the note to Admin first: say who is moving, where, and why (at least a sentence).'); return }
    try {
      await xdl('xdl_hr_move_request', {
        p_email: mv.email, p_department: mvForm.department, p_rank: mvForm.rank,
        p_reports_to: mvForm.rank === 'DepartmentHead' ? null : (mvForm.boss || null), p_note: mvForm.note
      })
      setMsg('Note sent to Admin. If Admin has not answered in 24 hours the move takes effect by itself, and the log will show Admin did not block it.')
      setMv(null)
      await loadMoves()
    } catch (e) { setErr(e.message) }
  }

  const MOVE_STATUS = {
    waiting: ['Waiting for Admin', 'warn'],
    approved: ['Admin approved', 'ok'],
    declined: ['Admin declined', 'bad'],
    auto: ['Took effect: Admin away, did not block', 'ok']
  }

  const activeDepts = depts.filter(d => d.active !== false)
  const deptLabel = d => (d.parent_name ? d.parent_name + ' › ' : '') + d.name

  return (
    <div>
      <h3>Human Resources</h3>
      <p className="rai-lock">HR is the only team that hires, ends appointments and reassigns. Every action is logged and goes to Admin for review.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      <div className="rai-row">
        {[['hire', 'Hire'], ['people', 'People'], ['moves', 'Reassignments']].map(([k, l]) => (
          <button key={k} type="button" className={tab === k ? '' : 'small'} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'hire' && (
        <div className="rai-card">
          <h3>Invite someone</h3>
          <input placeholder="Email address" value={inv.email} onChange={e => setInv({ ...inv, email: e.target.value })} />
          <input placeholder="Name" value={inv.name} onChange={e => setInv({ ...inv, name: e.target.value })} />
          <select value={inv.department} onChange={e => setInv({ ...inv, department: e.target.value })}>
            <option value="">Choose a department</option>
            {activeDepts.map(d => <option key={d.id} value={d.id}>{deptLabel(d)}</option>)}
          </select>
          <select value={inv.rank} onChange={e => setInv({ ...inv, rank: e.target.value, boss: '' })}>
            {HIRE_RANKS.map(r => <option key={r} value={r}>{RANK_NAME[r]}</option>)}
          </select>
          {inv.rank === 'DepartmentHead'
            ? <p className="rai-lock">A Department Head reports to Management. A Group Supervisor reports to the Department Head, or to Management if the department has none.</p>
            : (
              <select value={inv.boss} onChange={e => setInv({ ...inv, boss: e.target.value })}>
                <option value="">{inv.rank === 'GroupSupervisor' ? 'Reports to Management (or choose the Department Head)' : 'Reports to (choose)'}</option>
                {bosses.map(b => <option key={b.email} value={b.email}>{b.name || b.email}</option>)}
              </select>
            )}
          <button type="button" onClick={hire}>Create invite</button>
          {code && (
            <div className="rai-card">
              <b>Invite code for {code.email}</b>
              <div style={{ fontSize: 24, letterSpacing: 4, margin: '6px 0' }}>{code.code}</div>
              <p className="rai-lock">Send this code to them privately. They open this app, tap "I have an invite", create an account with that same email, and enter the code. It works for 7 days.</p>
            </div>
          )}
        </div>
      )}

      {tab === 'people' && (
        <>
          <input placeholder="Search by name or email" value={q} onChange={e => setQ(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && loadList(q)} />
          <button type="button" className="small" onClick={() => loadList(q)}>Search</button>
          <p>{list.total} people</p>
          {list.rows.map(r => (
            <div key={r.email} className="rai-card">
              <b>{r.name || r.email}</b> <span className={'pill ' + tone(r.status)}>{STATUS[r.status] || r.status}</span>
              <div>{r.email}</div>
              <div>{RANK_NAME[r.rank] || r.rank} · {r.department || 'No department'}{r.reports_to ? ` · reports to ${r.reports_to}` : ' · reports to Management'}</div>
              <div className="rai-row">
                {r.rank === 'Management' && <span className="rai-lock">Appointed by the CEO</span>}
                {r.rank !== 'Management' && r.status === 'active' && <button type="button" className="small" onClick={() => startMove(r)}>Reassign</button>}
                {r.rank !== 'Management' && (r.status === 'active' || r.status === 'restricted') && <button type="button" className="small" onClick={() => end(r)}>End appointment</button>}
                {r.rank !== 'Management' && r.status === 'invited' && <button type="button" className="small" onClick={() => end(r)}>Cancel invite</button>}
              </div>
              {mv && mv.email === r.email && (
                <div className="rai-card">
                  <b>Reassign {r.name || r.email}</b>
                  <select value={mvForm.department} onChange={e => setMvForm({ ...mvForm, department: e.target.value, boss: '' })}>
                    <option value="">New department</option>
                    {activeDepts.map(d => <option key={d.id} value={d.id}>{deptLabel(d)}</option>)}
                  </select>
                  <select value={mvForm.rank} onChange={e => setMvForm({ ...mvForm, rank: e.target.value, boss: '' })}>
                    {HIRE_RANKS.map(x => <option key={x} value={x}>{RANK_NAME[x]}</option>)}
                  </select>
                  {mvForm.rank !== 'DepartmentHead' && (
                    <select value={mvForm.boss} onChange={e => setMvForm({ ...mvForm, boss: e.target.value })}>
                      <option value="">{mvForm.rank === 'GroupSupervisor' ? 'Reports to Management (or choose the Department Head)' : 'Reports to (choose)'}</option>
                      {mvBosses.map(b => <option key={b.email} value={b.email}>{b.name || b.email}</option>)}
                    </select>
                  )}
                  <textarea rows={4} placeholder="Written note to Admin: who is moving, from where to where, and why"
                    value={mvForm.note} onChange={e => setMvForm({ ...mvForm, note: e.target.value })} />
                  <button type="button" onClick={reassign}>Send note to Admin</button>
                  <button type="button" className="small" onClick={() => setMv(null)}>Cancel</button>
                </div>
              )}
            </div>
          ))}
          {list.rows.length < list.total && <button type="button" onClick={more}>Show more</button>}
        </>
      )}

      {tab === 'moves' && (
        <>
          {moves.length === 0 && <p>No reassignments yet.</p>}
          {moves.map(m => {
            const [label, t] = MOVE_STATUS[m.status] || [m.status, 'warn']
            return (
              <div key={m.id} className="rai-card">
                <span className={'pill ' + t}>{label}</span> <b>{m.name || m.email}</b>
                <div>To {m.to_department} · {RANK_NAME[m.to_rank] || m.to_rank}</div>
                <div>Sent {new Date(m.created_at).toLocaleString()}{m.status === 'waiting' ? ` · takes effect ${new Date(m.due_at).toLocaleString()}` : ''}</div>
                <div>Note: {m.note}</div>
                {m.admin_feedback && <div>Admin: {m.admin_feedback}</div>}
              </div>
            )
          })}
          <button type="button" className="small" onClick={loadMoves}>Refresh</button>
        </>
      )}
    </div>
  )
}
