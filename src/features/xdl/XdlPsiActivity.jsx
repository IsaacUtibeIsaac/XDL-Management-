import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'
import XdlPsiRisk from './XdlPsiRisk.jsx'

const APP = { dl: 'Digital Ledger', xdl: 'XDL-Management' }

function when(iso) {
  if (!iso) return 'never'
  const d = new Date(iso)
  return isNaN(d) ? '' : d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

function device(ua) {
  const u = ua || ''
  const os = /Android/i.test(u) ? 'Android' : /iPhone|iPad/i.test(u) ? 'iOS' : /Windows/i.test(u) ? 'Windows'
    : /Mac OS/i.test(u) ? 'Mac' : /Linux/i.test(u) ? 'Linux' : 'unknown system'
  const br = /Edg/.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome'
    : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'browser'
  return br + ' on ' + os
}

function flags(s) {
  const f = []
  if (s.new_device) f.push('new device')
  if (s.new_network) f.push('new network')
  return f.join(', ')
}

function place(s) {
  if (!s.country) return 'location unknown'
  let name = s.country
  try {
    name = new Intl.DisplayNames(['en'], { type: 'region' }).of(s.country)
  } catch {}
  return s.org ? name + ' · ' + s.org : name
}

function esc(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function tableHtml(heads, rows) {
  if (!rows.length) return '<p>Nothing recorded in this period.</p>'
  return '<div class="wrap"><table><thead><tr>' + heads.map(h => '<th>' + esc(h) + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>'
}

// A page for people to read and keep: the evidence of who signed in, from where, and when.
function buildReport(r) {
  const lastOf = a => (r.latest.find(x => x.app === a) || {}).last_at
  const appRows = ['dl', 'xdl'].map(a => {
    const x = r.apps.find(y => y.app === a) || {}
    return [APP[a], x.sessions || 0, x.people || 0, x.ips || 0, x.new_devices || 0, x.new_networks || 0, when(lastOf(a))]
  })
  const peopleRows = r.people.map(p => [p.email, APP[p.app] || p.app, p.sessions, p.ips, p.networks,
    p.new_devices, p.new_networks, when(p.first_at), when(p.last_at)])
  const recentRows = r.recent.map(s => [when(s.at), APP[s.app] || s.app, s.email, s.business, s.ip, place(s),
    s.net, device(s.ua), flags(s)])
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PSI activity report</title>
<style>
  body { font-family: system-ui, Arial, sans-serif; margin: 0 auto; max-width: 1000px; padding: 16px; color: #1a1a1a; }
  h1 { color: #0b3d91; margin-bottom: 4px; }
  h2 { color: #0b3d91; border-bottom: 2px solid #c9a227; padding-bottom: 4px; margin-top: 28px; }
  .meta { color: #555; }
  .wrap { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th { background: #0b3d91; color: #fff; text-align: left; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; vertical-align: top; }
  tr:nth-child(even) td { background: #f6f8fc; }
  footer { margin-top: 28px; color: #777; font-size: 12px; }
</style></head><body>
<h1>PSI activity report</h1>
<p class="meta">Winfieldtec · Digital Ledger and XDL-Management<br>
Covers the last ${esc(r.days)} days. Made on ${esc(when(r.generated_at))}.</p>
<h2>Summary by app</h2>
${tableHtml(['App', 'Sign-ins', 'People', 'Different IPs', 'New-device sign-ins', 'New-network sign-ins', 'Last sign-in ever recorded'], appRows)}
<h2>People</h2>
${tableHtml(['Email', 'App', 'Sign-ins', 'IPs', 'Networks', 'New devices', 'New networks', 'First seen', 'Last seen'], peopleRows)}
<h2>Latest sign-ins (up to 100)</h2>
${tableHtml(['Time', 'App', 'Email', 'Business', 'IP address', 'Country and provider', 'Network', 'Device', 'Flags'], recentRows)}
<footer>
  Notes: an IP address shows the internet connection used, not who a person is, and phones often change networks.
  Country and provider are estimates from the IP address.
  A repeat sign-in from the same device and network within 10 minutes is not logged again.
  This report holds personal data. Keep it private and share it only with the people who need it.
</footer>
</body></html>`
}

// What is happening in Digital Ledger and XDL-Management: every recorded sign-in, with the reasons to look twice.
export default function XdlPsiActivity() {
  const [days, setDays] = useState(7)
  const [r, setR] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    setErr('')
    setR(null)
    xdl('psi_activity_report', { p_days: days }).then(setR).catch(e => setErr(e.message))
  }, [days])

  function download() {
    const url = URL.createObjectURL(new Blob([buildReport(r)], { type: 'text/html' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'psi-activity-report-' + new Date().toISOString().slice(0, 10) + '.html'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  if (err) return <p className="auth-error">{err}</p>
  if (!r) return <p>Loading...</p>

  const lastOf = a => (r.latest.find(x => x.app === a) || {}).last_at
  const stale = a => !lastOf(a) || Date.now() - new Date(lastOf(a)).getTime() > 24 * 3600 * 1000

  return (
    <div>
      <div className="rai-row">
        {[1, 7, 30].map(d => (
          <button key={d} type="button" className={days === d ? '' : 'small'} onClick={() => setDays(d)}>
            {d === 1 ? '24 hours' : d + ' days'}
          </button>
        ))}
        <button type="button" onClick={download}>Download report</button>
      </div>

      <XdlPsiRisk days={days} />

      {['dl', 'xdl'].map(a => {
        const x = r.apps.find(y => y.app === a) || {}
        return (
          <div key={a} className="rai-card">
            <b>{APP[a]}</b>
            <div>{x.sessions || 0} sign-ins · {x.people || 0} people · {x.ips || 0} IP addresses</div>
            <div>{x.new_devices || 0} new-device · {x.new_networks || 0} new-network</div>
            <div>Last sign-in recorded: {when(lastOf(a))}</div>
            {stale(a) && (
              <p className="rai-lock">
                Nothing recorded in the last 24 hours. Either nobody signed in, or this app is not reporting.
              </p>
            )}
          </div>
        )
      })}

      <h3>People</h3>
      {r.people.length === 0 && <p>No sign-ins in this period.</p>}
      {r.people.map(p => (
        <div key={p.email + p.app} className="rai-card">
          <b>{p.email}</b> <small>({APP[p.app] || p.app})</small>
          <div>{p.sessions} sign-ins · {p.ips} IPs · {p.networks} networks</div>
          <div>First {when(p.first_at)} · last {when(p.last_at)}</div>
          {(p.new_devices > 0 || p.new_networks > 0) && (
            <div>{p.new_devices} new-device · {p.new_networks} new-network</div>
          )}
        </div>
      ))}

      <h3>Latest sign-ins</h3>
      {r.recent.map((s, i) => (
        <div key={i} className="row">
          <span>
            <b>{s.email}</b> <small>({APP[s.app] || s.app}{s.business ? ' · ' + s.business : ''})</small>
            <div>{when(s.at)} · {s.ip} · {device(s.ua)}</div>
            <div><small>{place(s)}</small></div>
          </span>
          {flags(s) && <span className="pill warn">{flags(s)}</span>}
        </div>
      ))}
      <p className="rai-lock">
        An IP address shows the connection used, not who someone is, and phones change networks often.
        Country and provider are estimates from the IP address.
      </p>
    </div>
  )
}
