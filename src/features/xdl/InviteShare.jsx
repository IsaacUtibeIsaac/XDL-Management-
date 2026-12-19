import { useState } from 'react'

// Sends an invite by WhatsApp, email or the phone's share menu. The message carries this app's own address.
export default function InviteShare({ email, code }) {
  const [copied, setCopied] = useState(false)
  const link = window.location.origin
  const text =
    'You have been invited to join Winfieldtec on XDL-Management.\n\n' +
    '1. Open ' + link + '\n' +
    '2. Tap "I have an invite" and create an account with this email: ' + email + '\n' +
    '3. Enter your invite code: ' + code + '\n\n' +
    'The code works for 7 days. Please keep it private.'

  const whatsapp = 'https://wa.me/?text=' + encodeURIComponent(text)
  const mail = 'mailto:' + email + '?subject=' + encodeURIComponent('Your XDL-Management invite') +
    '&body=' + encodeURIComponent(text)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  async function share() {
    try { await navigator.share({ title: 'XDL-Management invite', text }) } catch {}
  }

  return (
    <div className="rai-card">
      <b>Invite code for {email}</b>
      <div style={{ fontSize: 24, letterSpacing: 4, margin: '6px 0' }}>{code}</div>
      <p className="rai-lock">
        Send this privately. It works for 7 days, and only for this email address.
      </p>
      <div className="rai-row">
        <a href={whatsapp} target="_blank" rel="noopener noreferrer"><button type="button">Share on WhatsApp</button></a>
        <a href={mail}><button type="button">Send by email</button></a>
        {typeof navigator !== 'undefined' && navigator.share && (
          <button type="button" className="small" onClick={share}>More options</button>
        )}
        <button type="button" className="small" onClick={copy}>{copied ? 'Copied' : 'Copy message'}</button>
      </div>
    </div>
  )
}
