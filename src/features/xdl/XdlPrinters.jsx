import { useState, useEffect } from 'react'
import { xdl } from '../../lib/xdl.js'

const naira = n => '₦' + Math.round(Number(n) || 0).toLocaleString('en-NG')
const LIMIT = 29
const STATUS = { in_stock: 'In stock', assigned: 'With a merchant', lost: 'Lost', retired: 'Retired' }

// Who holds each printer, who should get one next, and which ones are due back.
export default function XdlPrinters() {
  const [printers, setPrinters] = useState([])
  const [merchants, setMerchants] = useState([])
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [add, setAdd] = useState({ serial: '', model: '', cost: '', note: '' })
  const [give, setGive] = useState({ printer: '', business: '', note: '' })

  async function load() {
    setErr('')
    try {
      const [p, ins] = await Promise.all([xdl('xdl_printer_list'), xdl('xdl_merchant_insight', { p_days: 30 })])
      setPrinters(p || [])
      setMerchants((ins && ins.merchants) || [])
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  const held = new Set(printers.filter(p => p.status === 'assigned').map(p => p.business_id))
  const waiting = merchants.filter(m => !held.has(m.business_id))
  const inStock = printers.filter(p => p.status === 'in_stock')
  const withMerchants = printers.filter(p => p.status === 'assigned')
  const due = withMerchants.filter(p => p.idle_days !== null && p.idle_days >= LIMIT)

  async function run(fn, args, done) {
    setErr(''); setMsg('')
    try {
      await xdl(fn, args)
      setMsg(done)
      await load()
      return true
    } catch (e) {
      setErr(e.message)
      return false
    }
  }

  async function register() {
    const ok = await run('xdl_printer_add', {
      p_serial: add.serial, p_model: add.model, p_cost: Number(add.cost) || 0, p_note: add.note
    }, 'Printer registered.')
    if (ok) setAdd({ serial: '', model: '', cost: '', note: '' })
  }

  async function handOut() {
    if (!give.printer || !give.business) { setErr('Choose a printer and a merchant.'); return }
    const ok = await run('xdl_printer_assign', {
      p_id: give.printer, p_business: give.business, p_note: give.note
    }, 'Printer handed out.')
    if (ok) setGive({ printer: '', business: '', note: '' })
  }

  async function back(p, outcome) {
    let note = ''
    if (outcome !== 'retrieved') {
      note = window.prompt(outcome === 'lost' ? 'What happened to it?' : 'Why is it being retired?') || ''
      if (note.trim().length < 5) { setErr('A note of at least 5 characters is needed.'); return }
    }
    await run('xdl_printer_return', { p_id: p.id, p_outcome: outcome, p_note: note },
      outcome === 'retrieved' ? 'Marked retrieved. It is back in stock.' : 'Recorded.')
  }

  const Card = ({ title, value }) => (
    <div className="rai-card"><b>{title}</b><div style={{ fontSize: 24 }}>{value}</div></div>
  )

  return (
    <div>
      <p className="rai-lock">
        A printer goes to a merchant on loan. If no receipt is issued for {LIMIT} days after it is handed over, it is due back.
        Every action is logged.
      </p>
      {err && <p className="auth-error">{err}</p>}
      {msg && <p className="rai-lock">{msg}</p>}

      <Card title="In stock" value={inStock.length} />
      <Card title="With merchants" value={withMerchants.length} />
      <Card title={`Due back (${LIMIT} days without a receipt)`} value={due.length} />

      <h3>Due back now</h3>
      {due.length === 0 && <p>None.</p>}
      {due.map(p => (
        <div key={p.id} className="rai-card">
          <b>{p.business}</b> · {p.serial}
          <div>No receipt for {p.idle_days} days{p.last_receipt ? '' : ' since the handover'}</div>
          <div className="rai-row">
            <button type="button" onClick={() => back(p, 'retrieved')}>Mark retrieved</button>
            <button type="button" className="small" onClick={() => back(p, 'lost')}>Lost</button>
          </div>
        </div>
      ))}

      <h3>Hand out a printer</h3>
      <div className="rai-card">
        <select value={give.printer} onChange={e => setGive({ ...give, printer: e.target.value })}>
          <option value="">Choose a printer in stock</option>
          {inStock.map(p => <option key={p.id} value={p.id}>{p.serial}{p.model ? ' · ' + p.model : ''}</option>)}
        </select>
        <select value={give.business} onChange={e => setGive({ ...give, business: e.target.value })}>
          <option value="">Choose a merchant (busiest first)</option>
          {waiting.map(m => (
            <option key={m.business_id} value={m.business_id}>
              {m.name} · {m.receipts_per_day} receipts a day · stock {naira(m.stock_cost)}
            </option>
          ))}
        </select>
        <input placeholder="Note (optional)" value={give.note} onChange={e => setGive({ ...give, note: e.target.value })} />
        <button type="button" onClick={handOut}>Hand out</button>
        <p className="rai-lock">The list shows merchants without a printer, busiest first, with their stock at cost.</p>
      </div>

      <h3>Register a printer</h3>
      <div className="rai-card">
        <input placeholder="Serial number" value={add.serial} onChange={e => setAdd({ ...add, serial: e.target.value })} />
        <input placeholder="Model" value={add.model} onChange={e => setAdd({ ...add, model: e.target.value })} />
        <input inputMode="decimal" placeholder="What it cost (₦)" value={add.cost} onChange={e => setAdd({ ...add, cost: e.target.value })} />
        <input placeholder="Note (optional)" value={add.note} onChange={e => setAdd({ ...add, note: e.target.value })} />
        <button type="button" onClick={register}>Register</button>
      </div>

      <h3>All printers ({printers.length})</h3>
      {printers.length === 0 && <p>None registered yet.</p>}
      {printers.map(p => (
        <div key={p.id} className="rai-card">
          <b>{p.serial}</b>{p.model ? ` · ${p.model}` : ''} <span className="pill">{STATUS[p.status] || p.status}</span>
          <div>Cost {naira(p.cost)}{p.business ? ` · ${p.business}` : ''}</div>
          {p.status === 'assigned' && (
            <div>
              Handed over {new Date(p.assigned_at).toLocaleDateString('en-GB')} · no receipt for {p.idle_days} days
            </div>
          )}
          <div className="rai-row">
            {p.status === 'assigned' && <button type="button" className="small" onClick={() => back(p, 'retrieved')}>Retrieved</button>}
            {p.status === 'assigned' && <button type="button" className="small" onClick={() => back(p, 'lost')}>Lost</button>}
            {p.status === 'in_stock' && <button type="button" className="small" onClick={() => back(p, 'retired')}>Retire</button>}
          </div>
        </div>
      ))}
    </div>
  )
}
