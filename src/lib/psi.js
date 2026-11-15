import { supabase } from './supabase.js'

// A random id kept on this device. It is not a fingerprint: it is only used to tell
// "a device this person has used before" from "a new one".
function deviceId() {
  try {
    let d = localStorage.getItem('psi_device')
    if (!d) {
      d = crypto.randomUUID()
      localStorage.setItem('psi_device', d)
    }
    return d
  } catch {
    return 'unknown'
  }
}

// Tell the database about this sign-in. The database reads the network address itself.
// It never blocks the app: if this fails, nothing happens.
export function recordSession(app, businessId) {
  if (!supabase) return
  supabase
    .rpc('psi_record_session', { p_app: app, p_device: deviceId(), p_business: businessId || null })
    .then(() => {}, () => {})
}
