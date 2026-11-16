import { useState } from 'react'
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

// Ranks: Agent -> Supervisor -> Group Supervisor -> Management. Each person sees only their part.
function baseViews(me) {
  const boss = me.rank === 'Supervisor' || me.rank === 'GroupSupervisor' || me.rank === 'DepartmentHead'
  if (me.level === 'Management') {
    return [['Overview', XdlOverview], ['Sales teams', XdlSales], ['Staff', XdlStaff], ['Support desk', XdlTickets], ['Legal', XdlLegal],
            ['Departments', XdlDepartments], ['Admins', XdlAdmins], ['Reviews', XdlReviews], ['PSI', XdlPsi], ['Activity', XdlAudit]]
  }
  if (me.level === 'Marketer') {
    return boss ? [['Sales team', XdlSales], ['Staff', XdlStaff]] : [['Portfolio', XdlPortfolio]]
  }
  if (me.level === 'Support') {
    return boss ? [['Support desk', XdlTickets], ['Staff', XdlStaff]] : [['Support desk', XdlTickets]]
  }
  if (me.level === 'Legal') {
    return boss ? [['Legal', XdlLegal], ['Staff', XdlStaff]] : [['Legal', XdlLegal]]
  }
  if (me.level === 'General') {
    return boss ? [['Staff', XdlStaff]] : []
  }
  return []
}

// Each person sees only their own department's tools. The activity log is only for the CEO and Cybersecurity & PSI.
function viewsFor(me) {
  const views = baseViews(me)
  if (me.level === 'Management') return views
  if (me.queue === 'finance' || me.queue === 'engineering') views.unshift(['Tickets', XdlTickets])
  if (me.is_admin) {
    if (!views.some(v => v[0] === 'Staff')) views.push(['Staff', XdlStaff])
    views.push(['Reviews', XdlReviews])
  }
  if (me.psi_access) views.push(['PSI', XdlPsi])
  if (me.activity_access) views.push(['Activity', XdlAudit])
  return views
}

export default function Xdl({ me }) {
  const views = viewsFor(me)
  const [name, setName] = useState(views.length ? views[0][0] : '')
  const current = views.find(v => v[0] === name) || views[0]
  if (!current) return <div className="screen"><p>Your department's tools are not set up yet. Your supervisor will tell you what to do.</p></div>
  const View = current[1]

  // In a role preview, Management has no accounts of its own, so this screen has nothing to load.
  if (me.preview && (View === XdlPortfolio || View === XdlTickets)) {
    return (
      <div className="screen">
        <h2>{me.department}</h2>
        <p className="rai-lock">
          Preview: this screen works with the signed-in person's own accounts or queue, which the CEO does not have,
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
