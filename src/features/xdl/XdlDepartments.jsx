import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const KIND = { sales: 'Sales tools', support: 'Support tools', legal: 'Legal tools', general: 'No special tools yet' }

// CEO: the company structure. Switch departments on as the company grows.
export default function XdlDepartments() {
  const [depts, setDepts] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [nd, setNd] = useState({ name: '', kind: 'general', parent: '' })

  async function load() {
    setErr('')
    try { setDepts(await xdl('xdl_departments_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function run(fn, args, done) {
    setMsg(''); setErr('')
    try { await xdl(fn, args); setMsg(done); await load(); return true } catch (e) { setErr(e.message); return false }
  }

  const tops = depts.filter(d => !d.parent_id)
  const kids = id => depts.filter(d => d.parent_id === id)

  function Row({ d, indent }) {
    return (
      <div className="row" style={{ marginLeft: indent ? 18 : 0 }}>
        <span>
          <b>{d.name}</b> <span className={'pill ' + (d.active ? 'ok' : 'bad')}>{d.active ? 'On' : 'Off'}</span>
          <div>{KIND[d.kind] || d.kind} · {d.staff} active staff · priority {d.priority}</div>
        </span>
        <button type="button" className="small" onClick={() => run('xdl_department_set_active', { p_id: d.id, p_active: !d.active }, d.active ? 'Switched off.' : 'Switched on.')}>
          {d.active ? 'Switch off' : 'Switch on'}
        </button>
      </div>
    )
  }

  return (
    <div>
      <h3>Company departments</h3>
      <p className="rai-lock">Only departments that are On can receive staff. A department can begin with one or two people.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      {tops.map(d => (
        <div key={d.id}>
          <Row d={d} />
          {kids(d.id).map(k => <Row key={k.id} d={k} indent />)}
        </div>
      ))}

      <div className="rai-card">
        <h3>Add a department</h3>
        <input placeholder="Department name" value={nd.name} onChange={e => setNd({ ...nd, name: e.target.value })} />
        <select value={nd.kind} onChange={e => setNd({ ...nd, kind: e.target.value })}>
          <option value="general">General (no special tools yet)</option>
          <option value="sales">Works like Sales (accounts and targets)</option>
          <option value="support">Works like Support (customer accounts, issues, documents)</option>
          <option value="legal">Works like Legal (legal documents)</option>
        </select>
        <select value={nd.parent} onChange={e => setNd({ ...nd, parent: e.target.value })}>
          <option value="">Top-level department</option>
          {tops.map(d => <option key={d.id} value={d.id}>Sub-department of {d.name}</option>)}
        </select>
        <button type="button" onClick={async () => {
          const args = { p_name: nd.name, p_kind: nd.kind }
          if (nd.parent) args.p_parent = nd.parent
          if (await run('xdl_department_save', args, 'Department saved. It starts switched on.')) setNd({ name: '', kind: 'general', parent: '' })
        }}>Save department</button>
      </div>
    </div>
  )
}
