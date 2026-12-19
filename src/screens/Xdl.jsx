import { useState, useEffect } from 'react'
import { xdl } from '../lib/xdl.js'
import XdlOverview from '../features/xdl/XdlOverview.jsx'
import XdlSales from '../features/xdl/XdlSales.jsx'
import XdlStaff from '../features/xdl/XdlStaff.jsx'
import XdlPortfolio from '../features/xdl/XdlPortfolio.jsx'
import XdlTickets from '../features/xdl/XdlTickets.jsx'
import XdlAudit from '../features/xdl/XdlAudit.jsx'
import XdlLegal from '../features/xdl/XdlLegal.jsx'
import XdlDepartments from '../features/xdl/XdlDepartments.jsx'
import XdlAdmins from '../features/xdl/XdlAdmins.jsx'
import XdlReviews from '../features/xdl/XdlReviews.jsx'
import XdlPsi from '../features/xdl/XdlPsi.jsx'
import XdlHr from '../features/xdl/XdlHr.jsx'
import XdlMoves from '../features/xdl/XdlMoves.jsx'
import XdlForum from '../features/xdl/XdlForum.jsx'
import XdlPay from '../features/xdl/XdlPay.jsx'
import XdlAppointments from '../features/xdl/XdlAppointments.jsx'
import XdlComms from '../features/xdl/XdlComms.jsx'
import XdlFinance from '../features/xdl/XdlFinance.jsx'
import XdlFinAudit from '../features/xdl/XdlFinAudit.jsx'
import XdlLibrary from '../features/xdl/XdlLibrary.jsx'
import XdlOverride from '../features/xdl/XdlOverride.jsx'
import KycReview from '../features/kyc/KycReview.jsx'

// Ranks: Agent -> Supervisor -> Group Supervisor -> Department Head -> Management. Each person sees only their part.
function baseViews(me) {
  const boss = ['Supervisor', 'GroupSupervisor', 'DepartmentHead'].includes(me.rank)
  if (me.level === 'Management') {
    const v = [['Overview', XdlOverview], ['Sales teams', XdlSales], ['Staff', XdlStaff], ['Support desk', XdlTickets],
               ['KYC review', KycReview], ['Legal', XdlLegal],
               ['Departments', XdlDepartments], ['Admins', XdlAdmins], ['Reviews', XdlReviews], ['Reassignments', XdlMoves],
               ['Expansion', XdlForum], ['Pay', XdlPay], ['PSI', XdlPsi]]
        if (me.is_ceo) v.push(['Appointments', XdlAppointments], ['Finance', XdlFinance], ['Audit trail', XdlFinAudit], ['Activity', XdlAudit], ['Override', XdlOverride])
    return v
  }
  if (me.level === 'Marketer') {
    return boss ? [['Sales team', XdlSales], ['Staff', XdlStaff]] : [['Portfolio', XdlPortfolio]]
  }
  if (me.level === 'Support') {
    return boss
      ? [['Support desk', XdlTickets], ['KYC review', KycReview], ['Staff', XdlStaff]]
      : [['Support desk', XdlTickets], ['KYC review', KycReview]]
  }
  if (me.level === 'Legal') {
    return boss ? [['Legal', XdlLegal], ['Staff', XdlStaff]] : [['Legal', XdlLegal]]
  }
  if (me.level === 'General') {
    return boss ? [['Staff', XdlStaff]] : []
  }
  return []
}

// Each person sees only their own department's tools.
// HR hires, ends and reassigns. Admin reviews reassignments and integrates new services.
// The activity log and appointments are for the CEO (the activity log also for Cybersecurity & PSI).
// Finance is for the Finance team and the CEO. The financial audit trail is for Internal Audit and the CEO.
// The product library is for departments marked as library keepers, and for Management.
function viewsFor(me, lib) {
  const views = baseViews(me)
  if (me.level !== 'Management') {
    if (me.is_hr) views.unshift(['HR', XdlHr])
    if (me.finance_access) views.unshift(['Finance', XdlFinance])
    if (me.queue === 'finance' || me.queue === 'engineering') views.unshift(['Tickets', XdlTickets])
    if (me.is_admin) {
      if (!views.some(v => v[0] === 'Staff')) views.push(['Staff', XdlStaff])
      views.push(['Reviews', XdlReviews], ['Reassignments', XdlMoves], ['Expansion', XdlForum])
    }
    if (me.psi_access) views.push(['PSI', XdlPsi])
    if (me.fin_audit_access) views.push(['Audit trail', XdlFinAudit])
    if (me.activity_access) views.push(['Activity', XdlAudit])
  }
  if (lib) views.push(['Library', XdlLibrary])
  views.push(['Messages', XdlComms])
  return views
}

export default function Xdl({ me }) {
  const [lib, setLib] = useState(false)

  // Ask the database whether this person may review library photos
  useEffect(() => {
    if (me.preview) { setLib(false); return }
    xdl('xdl_is_librarian').then(v => setLib(v === true)).catch(() => setLib(false))
  }, [me.email, me.preview])

  const views = viewsFor(me, lib)
  const [name, setName] = useState(views.length ? views[0][0] : '')
  const current = views.find(v => v[0] === name) || views[0]
  if (!current) return <div className="screen"><p>Your department's tools are not set up yet. Your supervisor will tell you what to do.</p></div>
  const View = current[1]

  // In a role preview, Management has no accounts of its own, so these screens have nothing to load.
  if (me.preview && (View === XdlPortfolio || View === XdlTickets || View === XdlComms)) {
    return (
      <div className="screen">
        <h2>{me.department}</h2>
        <p className="rai-lock">
          Preview: this screen works with the signed-in person's own accounts, queue or messages, which the CEO does not have,
          so nothing loads here. To test it for real, sign in with a test account in that department.
        </p>
      </div>
    )
  }

  return (
    <div className="screen">
      <h2>{me.level === 'Management' ? 'Management' : me.department}{me.is_admin && me.level !== 'Management' ? ' · Admin' : ''}</h2>
      {views.length > 1 && (
        <div className="rai-row">
          {views.map(([n]) => (
            <button key={n} type="button" className={n === current[0] ? '' : 'small'} onClick={() => setName(n)}>{n}</button>
          ))}
        </div>
      )}
      <View me={me} />
    </div>
  )
}
