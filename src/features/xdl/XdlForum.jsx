import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Number(n || 0).toLocaleString('en-NG')
const KIND = { expansion: 'Expansion', tools: 'Tools', budget: 'Budget', other: 'Other' }
const STATUS = {
  proposed: ['Proposed', 'warn'],
  approved: ['Approved by the CEO', 'ok'],
  handed_to_admin: ['With Admin to integrate', 'warn'],
  live: ['Live', 'ok'],
  dropped: ['Dropped', 'bad']
}
const TOOL_STATUS = { needed: 'Needed', budgeted: 'Budgeted', acquired: 'Acquired' }

// Management plans expansion here. The CEO approves, Management hands the plan to Admin,
// Admin integrates the new service arm and marks it live. Admin only sees plans handed to it.
export default function XdlForum({ me }) {
  const isMgmt = me.level === 'Management'
  const isCeo = !!me.is_ceo
  const canLive = !!me.is_admin || isCeo
  const [tab, setTab] = useState('plans')
  const [threads, setThreads] = useState([])
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState('')
  const [reply, setReply] = useState('')
  const [form, setForm] = useState({ title: '', kind: 'expansion', plan: '', budget: '' })
  const [adding, setAdding] = useState(false)
  const [tools, setTools] = useState([])
  const [tf, setTf] = useState({ id: null, name: '', purpose: '', cost: '', status: 'needed' })

  async function loadThreads() {
    try { setThreads(await xdl('xdl_forum_list') || []) } catch (e) { setErr(e.message) }
  }
  async function loadTools() {
    if (!isMgmt) return
    try { setTools(await xdl('xdl_tool_list') || []) } catch (e) { setErr(e.message) }
  }
  async function openThread(id) {
    setErr('')
    try { setOpen(await xdl('xdl_forum_get', { p_id: id })) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { loadThreads(); loadTools() }, [])

  async function create() {
    setErr('')
    try {
      const id = await xdl('xdl_forum_create', {
        p_title: form.title, p_kind: form.kind, p_plan: form.plan, p_budget: Number(form.budget) || 0
      })
      setForm({ title: '', kind: 'expansion', plan: '', budget: '' })
      setAdding(false)
      await loadThreads()
      await openThread(id)
    } catch (e) { setErr(e.message) }
  }
  async function post() {
    setErr('')
    try {
      await xdl('xdl_forum_post', { p_id: open.id, p_body: reply })
      setReply('')
      await openThread(open.id); await loadThreads()
    } catch (e) { setErr(e.message) }
  }
  async function setStatus(status) {
    let note = ''
    if (status === 'live') {
      note = window.prompt('What was integrated, and how do you know it works?') || ''
      if (!note.trim()) return
    }
    if (status === 'dropped') {
      note = window.prompt('Why is this plan being dropped?') || ''
      if (!note.trim()) return
    }
    setErr('')
    try {
      await xdl('xdl_forum_status', { p_id: open.id, p_status: status, p_note: note })
      await openThread(open.id); await loadThreads()
    } catch (e) { setErr(e.message) }
  }
  async function saveTool() {
    setErr('')
    try {
      await xdl('xdl_tool_save', {
        p_id: tf.id, p_name: tf.name, p_purpose: tf.purpose, p_cost: Number(tf.cost) || 0, p_status: tf.status
      })
      setTf({ id: null, name: '', purpose: '', cost: '', status: 'needed' })
      await loadTools()
    } catch (e) { setErr(e.message) }
  }

  const needed = tools.filter(t => t.status !== 'acquired')
  const toBudget = tools.filter(t => t.status === 'needed').reduce((a, t) => a + Number(t.est_cost), 0)
  const budgeted = tools.filter(t => t.status === 'budgeted').reduce((a, t) => a + Number(t.est_cost), 0)

  if (open) {
    const [label, t] = STATUS[open.status] || [open.status, 'warn']
    return (
      <div>
        <button type="button" className="small" onClick={() => { setOpen(null); setErr('') }}>Back</button>
        <h3>{open.title}</h3>
        <span className={'pill ' + t}>{label}</span> {KIND[open.kind]} · Budget {naira(open.budget)}
        <p style={{ whiteSpace: 'pre-wrap' }}>{open.plan}</p>
        {err && <p className="auth-error">{err}</p>}
        <div className="rai-row">
          {open.status === 'proposed' && isCeo && <button type="button" onClick={() => setStatus('approved')}>Approve</button>}
          {open.status === 'approved' && isMgmt && <button type="button" onClick={() => setStatus('handed_to_admin')}>Hand to Admin</button>}
          {open.status === 'handed_to_admin' && canLive && <button type="button" onClick={() => setStatus('live')}>Mark live</button>}
          {isMgmt && !['live', 'dropped'].includes(open.status) && <button type="button" className="small" onClick={() => setStatus('dropped')}>Drop</button>}
        </div>
        {open.status === 'proposed' && !isCeo && <p className="rai-lock">Waiting for the CEO to approve.</p>}
        {open.status === 'approved' && !isMgmt && <p className="rai-lock">Waiting for Management to hand this to Admin.</p>}
        <h3>Discussion</h3>
        {open.posts.map(p => (
          <div key={p.id} className={p.is_system ? 'row' : 'rai-card'}>
            <b>{p.by_role}</b> {!p.is_system && <span>· {p.by_email}</span>} <span>· {new Date(p.at).toLocaleString()}</span>
            <div style={{ whiteSpace: 'pre-wrap' }}>{p.body}</div>
          </div>
        ))}
        {open.status !== 'dropped' && (
          <>
            <textarea rows={3} placeholder="Add to the discussion" value={reply} onChange={e => setReply(e.target.value)} />
            <button type="button" onClick={post}>Post</button>
          </>
        )}
      </div>
    )
  }

  return (
    <div>
      <h3>{isMgmt ? 'Expansion forum' : 'New services to integrate'}</h3>
      {isMgmt && <p className="rai-lock">Plan, budget and track what the business needs. The CEO approves a plan, Admin integrates it.</p>}
      {err && <p className="auth-error">{err}</p>}
      {isMgmt && (
        <div className="rai-row">
          <button type="button" className={tab === 'plans' ? '' : 'small'} onClick={() => setTab('plans')}>Plans</button>
          <button type="button" className={tab === 'tools' ? '' : 'small'} onClick={() => setTab('tools')}>Tools</button>
        </div>
      )}

      {tab === 'plans' && (
        <>
          {isMgmt && !adding && <button type="button" onClick={() => setAdding(true)}>New plan</button>}
          {adding && (
            <div className="rai-card">
              <input placeholder="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              <select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })}>
                {Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <textarea rows={6} placeholder="Thought plan: what is the idea, why now, who does what, how will we know it works"
                value={form.plan} onChange={e => setForm({ ...form, plan: e.target.value })} />
              <input inputMode="decimal" placeholder="Budget in naira (0 if none)" value={form.budget}
                onChange={e => setForm({ ...form, budget: e.target.value })} />
              <button type="button" onClick={create}>Post plan</button>
              <button type="button" className="small" onClick={() => setAdding(false)}>Cancel</button>
            </div>
          )}
          {threads.length === 0 && <p>{isMgmt ? 'No plans yet.' : 'Nothing has been handed to Admin yet.'}</p>}
          {threads.map(k => {
            const [label, t] = STATUS[k.status] || [k.status, 'warn']
            return (
              <div key={k.id} className="rai-card" onClick={() => openThread(k.id)} style={{ cursor: 'pointer' }}>
                <b>{k.title}</b> <span className={'pill ' + t}>{label}</span>
                <div>{KIND[k.kind]} · Budget {naira(k.budget)} · {k.posts} messages</div>
              </div>
            )
          })}
        </>
      )}

      {tab === 'tools' && isMgmt && (
        <>
          <p>{needed.length} not yet acquired · {naira(toBudget)} still to budget · {naira(budgeted)} budgeted</p>
          {tools.map(x => (
            <div key={x.id} className="rai-card">
              <b>{x.name}</b> <span className={'pill ' + (x.status === 'acquired' ? 'ok' : x.status === 'budgeted' ? 'warn' : 'bad')}>{TOOL_STATUS[x.status]}</span>
              <div>{x.purpose} {x.est_cost > 0 && '· ' + naira(x.est_cost)}</div>
              <button type="button" className="small"
                onClick={() => setTf({ id: x.id, name: x.name, purpose: x.purpose, cost: String(x.est_cost), status: x.status })}>Edit</button>
            </div>
          ))}
          <div className="rai-card">
            <h3>{tf.id ? 'Edit tool' : 'Add a tool the business needs'}</h3>
            <input placeholder="Tool or equipment" value={tf.name} onChange={e => setTf({ ...tf, name: e.target.value })} />
            <input placeholder="What it is needed for" value={tf.purpose} onChange={e => setTf({ ...tf, purpose: e.target.value })} />
            <input inputMode="decimal" placeholder="Estimated cost in naira" value={tf.cost} onChange={e => setTf({ ...tf, cost: e.target.value })} />
            <select value={tf.status} onChange={e => setTf({ ...tf, status: e.target.value })}>
              {Object.entries(TOOL_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <button type="button" onClick={saveTool}>Save</button>
            {tf.id && <button type="button" className="small" onClick={() => setTf({ id: null, name: '', purpose: '', cost: '', status: 'needed' })}>Cancel</button>}
          </div>
        </>
      )}
    </div>
  )
}
