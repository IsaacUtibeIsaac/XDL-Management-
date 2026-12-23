import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

export default function XdlPsiRisk({ days }) {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    setList(null)
    setErr('')
    xdl('psi_risk_list', { p_days: days }).then(setList).catch(e => setErr(e.message))
  }, [days])

  if (err) return <p className="auth-error">{err}</p>
  if (!list) return <p>Checking risk...</p>

  return (
    <div>
      <h3>Risk alerts ({list.length})</h3>
      {list.length === 0 && <p>No sign-in reached the alert score in this period.</p>}
      {list.map((x, i) => (
        <div key={i} className="rai-card">
          <b>{x.email}</b> <span className="pill warn">score {x.score}</span>
          <div>{x.reasons}</div>
          <div><small>{new Date(x.at).toLocaleString('en-GB')} · {x.country || 'unknown'}</small></div>
        </div>
      ))}
    </div>
  )
}
