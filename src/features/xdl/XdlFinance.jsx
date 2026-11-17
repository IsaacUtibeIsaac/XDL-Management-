import { useState } from 'react'
import XdlFinWallets from './XdlFinWallets.jsx'
import XdlFinPrices from './XdlFinPrices.jsx'
import XdlFinPortfolio from './XdlFinPortfolio.jsx'
import XdlFinDiscounts from './XdlFinDiscounts.jsx'

// Finance dashboard: merchant wallets, supplier price comparison, monthly portfolio, discounts.
// Open to the Finance team and the CEO. Supervisors and above can change things.
const TABS = [
  ['wallets', 'Wallets', XdlFinWallets],
  ['prices', 'Supplier prices', XdlFinPrices],
  ['portfolio', 'Portfolio', XdlFinPortfolio],
  ['discounts', 'Discounts', XdlFinDiscounts]
]

export default function XdlFinance({ me }) {
  const [tab, setTab] = useState('wallets')
  const View = (TABS.find(t => t[0] === tab) || TABS[0])[2]
  return (
    <div>
      <h3>Finance</h3>
      <div className="rai-row">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" className={tab === k ? '' : 'small'} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      <View me={me} />
    </div>
  )
}
