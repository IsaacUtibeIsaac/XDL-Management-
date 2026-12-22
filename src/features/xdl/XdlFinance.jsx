import { useState } from 'react'
import XdlFinWallets from './XdlFinWallets.jsx'
import XdlFinPrices from './XdlFinPrices.jsx'
import XdlFinPortfolio from './XdlFinPortfolio.jsx'
import XdlFinDiscounts from './XdlFinDiscounts.jsx'
import XdlFinCredits from './XdlFinCredits.jsx'
import XdlMerchantInsight from './XdlMerchantInsight.jsx'
import XdlPrinters from './XdlPrinters.jsx'
import XdlPay from './XdlPay.jsx'

// Finance dashboard: merchant wallets, settlement, merchant figures, the printer register, supplier price comparison,
// merchant subscriptions and portfolio, discounts, and staff pay.
// Open to the Finance team and the CEO. Supervisors and above can change things.
const TABS = [
  ['wallets', 'Wallets', XdlFinWallets],
  ['settlement', 'Settlement', XdlFinCredits],
  ['insight', 'Merchant insight', XdlMerchantInsight],
  ['printers', 'Printers', XdlPrinters],
  ['prices', 'Supplier prices', XdlFinPrices],
  ['portfolio', 'Subscriptions & portfolio', XdlFinPortfolio],
  ['discounts', 'Discounts', XdlFinDiscounts],
  ['pay', 'Staff pay', XdlPay]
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
