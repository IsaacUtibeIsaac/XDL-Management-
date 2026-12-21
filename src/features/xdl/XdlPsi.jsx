import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import XdlPsiActivity from './XdlPsiActivity.jsx'

const SEV = { high: 'bad', medium: 'warn', low: 'ok' }
const MIN_SAMPLE = 30

function pct(v) { return v === null || v === undefined ? 'n/a' : v + '%' }

// Predictive Security Intelligence. Open to the CEO, Cybersecurity & PSI and Product & Engineering only.
export default function XdlPsi() {
    const [view, setView] = useState('activity')
  const views = [['activity', 'Activity report'], ['accuracy', 'Accuracy'], ['alerts', 'Alerts'], ['incidents', 'Incidents and drills'], ['settings', 'Settings']]
  return (
    <div>
      <h3>PSI</h3>
      <p className="rai-lock">PSI flags unusual activity for a person to check. It does not decide anything and never restricts anyone by itself.</p>
      <div className="rai-row">
        {views.map(([k, l]) => <button key={k} type="button" className={view === k ? '' : 'small'} onClick={() => setView(k)}>{l}</button>)}
      </div>
      {view === 'accuracy' && <Accuracy />}
      {view === 'activity' && <XdlPsiActivity />}
      {view === 'alerts' && <Alerts />}
      {view === 'incidents' && <Incidents />}
      {view === 'settings' && <Settings />}
    </div>
  )
}

function Accuracy() {
  const [days, setDays] = useState(30)
  const [r, setR] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    setErr('')
    xdl('psi_report', { p_days: days }).then(setR).catch(e => setErr(e.message))
  }, [days])
  if (err) return <p className="auth-error">{err}</p>
  if (!r) return <p>Loading...</p>

  const few = (n) => n < MIN_SAMPLE ? ` · only ${n} so far, too few to judge` : ` · from ${n}`
  const Card = ({ title, value, note }) => (
    <div className="rai-card"><b>{title}</b><div style={{ fontSize: 26 }}>{value}</div><div>{note}</div></div>
  )
  return (
    <div>
      <div className="rai-row">
        {[7, 30, 90].map(d => <button key={d} type="button" className={days === d ? '' : 'small'} onClick={() => setDays(d)}>{d} days</button>)}
      </div>
      <p>Target for each figure: {r.target}%. A figure only means something once there are enough events behind it.</p>
      <Card title="Detection rate: real incidents" value={pct(r.detection_real)}
        note={`Of real incidents, the share PSI flagged first${few(r.incidents_total)}`} />
      <Card title="Detection rate: staged drills" value={pct(r.detection_drills)}
        note={`Of drills run with test accounts, the share PSI caught${few(r.drills_total)}`} />
      <Card title="Alert precision" value={pct(r.precision)}
        note={`Of alerts checked by a person, the share that were real${few(r.alerts_confirmed + r.alerts_false)}. ${r.alerts_open} still waiting to be checked.`} />
      <Card title="Typical warning time" value={r.median_minutes_before === null ? 'n/a' : r.median_minutes_before + ' min'}
        note="Median time between the alert and the incident. Positive means PSI warned before it happened." />
      {r.by_rule.length > 0 && (
        <div className="rai-card">
          <b>By rule (use this to decide what to adjust)</b>
          {r.by_rule.map(x => <div key={x.rule} className="row"><span>{x.rule}</span><span>{x.alerts} alerts · {x.confirmed} real · {x.false_alarms} false</span></div>)}
        </div>
      )}
    </div>
  )
}

function Alerts() {
  const [filter, setFilter] = useState('open')
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState('')
  const [note, setNote] = useState('')

  async function load(f = filter) {
    setErr('')
    try { setRows(await xdl('psi_alert_list', { p_status: f }) || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load(filter) }, [filter])

  async function review(id, outcome) {
    setErr('')
    try { await xdl('psi_alert_review', { p_id: id, p_outcome: outcome, p_note: note }); setOpen(''); setNote(''); await load() } catch (e) { setErr(e.message) }
  }
  async function scan() {
    setErr(''); setMsg('')
    try { const n = await xdl('psi_scan'); setMsg(n + ' new alert(s) from the scan.'); await load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="rai-row">
        {[['open', 'Open'], ['confirmed', 'Confirmed'], ['false_alarm', 'False alarms'], ['all', 'All']].map(([k, l]) => (
          <button key={k} type="button" className={filter === k ? '' : 'small'} onClick={() => setFilter(k)}>{l}</button>
        ))}
        <button type="button" className="small" onClick={scan}>Scan now</button>
      </div>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      {rows.length === 0 && !err && <p>No alerts here.</p>}
      {rows.map(a => (
        <div key={a.id} className="rai-card">
          <span className={'pill ' + (SEV[a.severity] || '')}>{a.severity}</span>{' '}
          <b>{a.subject_email}</b> <small>({a.app === 'dl' ? 'Digital Ledger' : 'XDL-Management'})</small>
          <div>{a.evidence}</div>
          <div>{new Date(a.created_at).toLocaleString()} · rule {a.rule} · score {a.score}</div>
          {a.status !== 'open' && <div>Marked {a.status} by {a.reviewed_by}{a.note ? ': ' + a.note : ''}</div>}
          {open === a.id ? (
            <>
              <input placeholder="Note: what did you find?" value={note} onChange={e => setNote(e.target.value)} />
              <button type="button" onClick={() => review(a.id, 'confirmed')}>Real</button>
              <button type="button" onClick={() => review(a.id, 'false_alarm')}>False alarm</button>
              <button type="button" className="small" onClick={() => review(a.id, 'dismissed')}>Dismiss</button>
              <button type="button" className="small" onClick={() => { setOpen(''); setNote('') }}>Cancel</button>
            </>
          ) : (
            <button type="button" className="small" onClick={() => { setOpen(a.id); setNote('') }}>{a.status === 'open' ? 'Check this alert' : 'Change the result'}</button>
          )}
        </div>
      ))}
    </div>
  )
}

function Incidents() {
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const empty = { app: 'xdl', subject: '', kind: '', description: '', occurred: '', drill: false }
  const [f, setF] = useState(empty)

  async function load() {
    setErr('')
    try { setRows(await xdl('psi_incident_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function add() {
    setErr(''); setMsg('')
    try {
      await xdl('psi_incident_add', {
        p_app: f.app, p_subject: f.subject, p_kind: f.kind, p_description: f.description,
        p_occurred: f.occurred ? new Date(f.occurred).toISOString() : null, p_drill: f.drill
      })
      setF(empty); setMsg('Recorded. If PSI had an alert for that person within a day, it was linked automatically.')
      await load()
    } catch (e) { setErr(e.message) }
  }
  async function unlink(id) {
    try { await xdl('psi_incident_unlink', { p_id: id }); await load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <p className="rai-lock">Record every real security incident, and every staged drill. This is how we find out what PSI missed. Never let a real incident happen on purpose: run drills with test accounts.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      <div className="rai-card">
        <h3>Record an incident or drill</h3>
        <select value={f.app} onChange={e => setF({ ...f, app: e.target.value })}>
          <option value="xdl">XDL-Management</option>
          <option value="dl">Digital Ledger</option>
        </select>
        <input placeholder="Email of the account involved" value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} />
        <input placeholder="What kind of event? (for example account takeover)" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })} />
        <textarea rows={3} placeholder="What happened?" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
        <label>When did it happen?
          <input type="datetime-local" value={f.occurred} onChange={e => setF({ ...f, occurred: e.target.value })} />
        </label>
        <label><input type="checkbox" checked={f.drill} onChange={e => setF({ ...f, drill: e.target.checked })} /> This was a staged drill with a test account</label>
        <button type="button" onClick={add}>Save</button>
      </div>
      {rows.map(i => (
        <div key={i.id} className="row">
          <span>
            <span className={'pill ' + (i.caught ? 'ok' : 'bad')}>{i.caught ? 'PSI flagged it' : 'PSI missed it'}</span>{' '}
            <b>{i.kind}</b>{i.drill ? ' (drill)' : ''}
            <div>{i.subject_email || 'no account'} · {i.app === 'dl' ? 'Digital Ledger' : 'XDL-Management'} · {new Date(i.occurred_at).toLocaleString()}</div>
            {i.caught && <div>Alert came {i.minutes_before >= 0 ? i.minutes_before + ' min before' : Math.abs(i.minutes_before) + ' min after'} ({i.alert_severity})</div>}
          </span>
          {i.caught && <button type="button" className="small" onClick={() => unlink(i.id)}>Not a match</button>}
        </div>
      ))}
    </div>
  )
}

function Settings() {
  const [rows, setRows] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [edit, setEdit] = useState({ key: '', value: '', reason: '' })

  async function load() {
    setErr('')
    try { setRows(await xdl('psi_settings_list') || []) } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  async function save() {
    setErr(''); setMsg('')
    try {
      await xdl('psi_setting_save', { p_key: edit.key, p_value: Number(edit.value), p_reason: edit.reason })
      setEdit({ key: '', value: '', reason: '' }); setMsg('Saved. The change is in the activity log and sent to Admin for review.')
      await load()
    } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <p className="rai-lock">These numbers decide when PSI raises an alert. Change one only with a reason, and watch the Accuracy tab afterwards.</p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}
      {rows.map(s => (
        <div key={s.key} className="row" onClick={() => setEdit({ key: s.key, value: String(s.value), reason: '' })} style={{ cursor: 'pointer' }}>
          <span><b>{s.key}</b><div>{s.note}</div>{s.updated_by && <div>Last changed by {s.updated_by}</div>}</span>
          <b>{s.value}</b>
        </div>
      ))}
      {edit.key && (
        <div className="rai-card">
          <h3>Change {edit.key}</h3>
          <input type="number" value={edit.value} onChange={e => setEdit({ ...edit, value: e.target.value })} />
          <input placeholder="Reason for the change" value={edit.reason} onChange={e => setEdit({ ...edit, reason: e.target.value })} />
          <button type="button" onClick={save}>Save change</button>
          <button type="button" className="small" onClick={() => setEdit({ key: '', value: '', reason: '' })}>Cancel</button>
        </div>
      )}
    </div>
  )
}
