// Added for Aditya: plain-language takeaways shown above each dashboard, worked out from the same numbers as its tiles.
// Pure functions of the already-computed figures, so they are tested without rendering anything.
import { money, pct } from './format.js'

const times = (a, b) => (b > 0 ? a / b : null)

export function salesInsights({ total, yoy, latest, prev, byRegion, byCat, profit, profitYoy }) {
  const out = []
  if (total > 0 && byRegion.length > 1) out.push(`${byRegion[0].name} brings in ${pct(byRegion[0].value / total, 0)} of revenue (${money(byRegion[0].value)}).`)
  if (yoy != null) out.push(`Revenue ${yoy >= 0 ? 'grew' : 'fell'} ${pct(Math.abs(yoy))} in ${latest} compared with ${prev}.`)
  if (profitYoy != null) out.push(`Profit ${profitYoy >= 0 ? 'rose' : 'dropped'} ${pct(Math.abs(profitYoy))} over the same period.`)
  else if (profit < 0) out.push(`These sales made a loss of ${money(-profit)}.`)
  const losing = byCat.filter((c) => c.value < 0)
  if (losing.length) out.push(`${losing.map((c) => c.name).join(' and ')} ${losing.length === 1 ? 'loses' : 'lose'} money (${losing.map((c) => pct(c.value)).join(', ')} margin).`)
  else if (byCat.length > 1) out.push(`${byCat[0].name} has the best margin (${pct(byCat[0].value)}); ${byCat[byCat.length - 1].name} the thinnest (${pct(byCat[byCat.length - 1].value)}).`)
  return out
}

export function manpowerInsights({ attr, attrByDept, otAttr, companyAttr }) {
  const out = []
  const worst = [...attrByDept].sort((a, b) => b.value - a.value)[0]
  if (worst && attrByDept.length > 1) out.push(`${worst.name} loses the most people: ${pct(worst.value)} attrition against ${pct(attr)} overall.`)
  const x = times(otAttr[0].value, otAttr[1].value)
  if (x != null && Math.abs(x - 1) >= 0.1) out.push(`People who work overtime leave ${x.toFixed(1)}× as often as those who don't.`)
  if (companyAttr != null && Math.abs(attr - companyAttr) >= 0.005) out.push(`This group's attrition is ${attr > companyAttr ? 'above' : 'below'} the company-wide ${pct(companyAttr)}.`)
  return out
}

export function attendanceInsights({ rate, onTimeByDept, trend, topReason }) {
  const out = []
  out.push(`${pct(rate)} of staff-days were at work${trend && Math.abs(trend.rate) >= 0.0005 ? `, ${trend.rate > 0 ? 'up' : 'down'} ${Math.abs(trend.rate * 100).toFixed(1)} pts on ${trend.label}` : ''}.`)
  if (onTimeByDept.length > 1) out.push(`${onTimeByDept[0].name} is the most punctual department (${pct(onTimeByDept[0].value)} on time); ${onTimeByDept[onTimeByDept.length - 1].name} the least (${pct(onTimeByDept[onTimeByDept.length - 1].value)}).`)
  if (topReason) out.push(`The most common absence reason is ${topReason.name} (${pct(topReason.share, 0)} of absence records).`)
  return out
}
