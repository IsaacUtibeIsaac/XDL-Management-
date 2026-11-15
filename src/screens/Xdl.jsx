import { useState } from 'react'
import XdlOverview from '../features/xdl/XdlOverview.jsx'
import XdlSales from '../features/xdl/XdlSales.jsx'
import XdlStaff from '../features/xdl/XdlStaff.jsx'
import XdlPortfolio from '../features/xdl/XdlPortfolio.jsx'
import XdlSupport from '../features/xdl/XdlSupport.jsx'
import XdlAudit from '../features/xdl/XdlAudit.jsx'
import XdlLegal from '../features/xdl/XdlLegal.jsx'
import XdlDepartments from '../features/xdl/XdlDepartments.jsx'
import XdlAdmins from '../features/xdl/XdlAdmins.jsx'
import XdlReviews from '../features/xdl/XdlReviews.jsx'
import XdlPsi from '../features/xdl/XdlPsi.jsx'

// Ranks: Agent -> Supervisor -> Group Supervisor -> Management. Each person sees only their part.
function baseViews(me) {
  const boss = me.rank === 'Supervisor' || me.rank === 'GroupSupervisor'
  if (me.level === 'Management') {
    return [['Overview', XdlOverview], ['Sales teams', XdlSales], ['Staff', XdlStaff], ['Accounts', XdlSupport], ['Legal', XdlLegal],
            ['Departments', XdlDepartments], ['Admins', XdlAdmins], ['Reviews', XdlReviews], ['PSI', XdlPsi], ['Activity', XdlAudit]]
  }
  if (me.level === 'Marketer') {
    return boss ? [['Sales team', XdlSales], ['Staff', XdlStaff], ['Activity', XdlAudit]] : [['Portfolio', XdlPortfolio]]
  }
  if (me.level === 'Support') {
    return boss ? [['Accounts', XdlSupport], ['Staff', XdlStaff], ['Activity', XdlAudit]] : [['Accounts', XdlSupport]]
  }
  if (me.level === 'Legal') {
    return boss ? [['Legal', XdlLegal], ['Staff', XdlStaff], ['Activity', XdlAudit]] : [['Legal', XdlLegal]]
  }
  if (me.level === 'General') {
    return boss ? [['Staff', XdlStaff], ['Activity', XdlAudit]] : [['Activity', XdlAudit]]
  }
  return []
}

// An Admin keeps their own department's tabs and adds oversight: every decision to review, everyone's activity, all staff.
function viewsFor(me) {
  const views = baseViews(me)
  if (me.is_admin && me.level !== 'Management') {
    const have = new Set(views.map(v => v[0]))
    if (!have.has('Staff')) views.push(['Staff', XdlStaff])
    views.push(['Reviews', XdlReviews])
    if (!have.has('Activity')) views.push(['Activity', XdlAudit])
  }
  if (me.psi_access && me.level !== 'Management') views.push(['PSI', XdlPsi])
  return views
}

export default function Xdl({ me }) {
  const views = viewsFor(me)
  const [name, setName] = useState(views.length ? views[0][0] : '')
  const current = views.find(v => v[0] === name) || views[0]
  if (!current) return <div className="screen"><p>No XDL access.</p></div>
  const View = current[1]

  // In a role preview, Management has no accounts of its own, so this screen has nothing to load.
  if (me.preview && View === XdlPortfolio) {
    return (
      <div className="screen">
        <h2>{me.department}</h2>
        <p className="rai-lock">
          Preview: this screen shows a marketer's own assigned accounts and monthly target.
          Management has none, so nothing loads here. To test it for real, sign in with a test Sales Agent account.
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
