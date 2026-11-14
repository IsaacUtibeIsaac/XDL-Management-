
export const naira = n => '₦' + Math.round(Number(n) || 0).toLocaleString()

export function ago(ts) {
  if (!ts) return 'never'
  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return mins + ' min ago'
  const hours = Math.round(mins / 60)
  if (hours < 48) return hours + ' h ago'
  return Math.round(hours / 24) + ' days ago'
}

// Active in the last day, quiet for up to 3 days, silent after that.
export function health(ts) {
  if (!ts) return { label: 'Silent', tone: 'bad' }
  const hours = (Date.now() - new Date(ts).getTime()) / 3600000
  if (hours <= 24) return { label: 'Active', tone: 'ok' }
  if (hours <= 72) return { label: 'Quiet', tone: 'warn' }
  return { label: 'Silent', tone: 'bad' }
}

export const stageTone = s => (s === 'Funded' ? 'ok' : s === 'Active' ? 'warn' : 'bad')

export function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="statv">{value}</div>
      <div>{label}</div>
    </div>
  )
}

// "3 of 10" with a thin bar
export function Progress({ label, done, target }) {
  const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0
  return (
    <div style={{ margin: '6px 0' }}>
      <div>{label}: <b>{done}</b>{target > 0 ? ` of ${target}` : ' (no target set)'}</div>
      {target > 0 && (
        <div style={{ height: 8, background: '#e5e9f2', borderRadius: 4 }}>
          <div style={{ width: pct + '%', height: 8, background: pct >= 100 ? '#1a8a4a' : '#c9a227', borderRadius: 4 }} />
        </div>
      )}
    </div>
  )
}
