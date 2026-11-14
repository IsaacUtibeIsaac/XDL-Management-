import { useState } from 'react'
import XdlOverview from '../features/xdl/XdlOverview.jsx'
import XdlSales from '../features/xdl/XdlSales.jsx'
import XdlStaff from '../features/xdl/XdlStaff.jsx'
import XdlPortfolio from '../features/xdl/XdlPortfolio.jsx'
import XdlSupport from '../features/xdl/XdlSupport.jsx'
import XdlAudit from '../features/xdl/XdlAudit.jsx'
import XdlLegal from '../features/xdl/XdlLegal.jsx'

// Ranks: Agent -> Supervisor -> Group Supervisor -> Management. Each person sees only their part.
function viewsFor(me) {
  const boss = me.rank === 'Supervisor' || me.rank === 'GroupSupervisor'
  if (me.level === 'Management') {
    return [['Overview', XdlOverview], ['Sales teams', XdlSales], ['Staff', XdlStaff], ['Accounts', XdlSupport], ['Legal', XdlLegal], ['Activity', XdlAudit]]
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
  return []
}

export default function Xdl({ me }) {
  const views = viewsFor(me)
  const [name, setName] = useState(views.length ? views[0][0] : '')
  const current = views.find(v => v[0] === name) || views[0]
  if (!current) return <div className="screen"><p>No XDL access.</p></div>
  const View = current[1]

  return (
    <div className="screen">
      <h2>{me.level === 'Management' ? 'Management' : me.department}</h2>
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
