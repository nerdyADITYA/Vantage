// Added for Aditya: pure grouping/aggregation used by every chart, so filters and the
// customise menu only change inputs to one tested function.

export const getter = (k) => (typeof k === 'function' ? k : (r) => r[k])

export const sum = (rows, k) => { const f = getter(k); let s = 0; for (const r of rows) s += Number(f(r)) || 0; return s }

export const distinct = (rows, k) => { const f = getter(k); return new Set(rows.map(f)).size }

/**
 * Group rows and reduce each group to one value.
 * agg: 'sum' | 'avg' | 'count' | 'rate' (share of rows whose metric is truthy)
 * sort: 'desc' | 'asc' | 'name' | 'none'; `order` (array of names) wins over sort.
 * topN > 0 keeps the N largest groups; `other: true` folds the rest into "Other".
 */
export function aggregate(rows, { groupBy, metric, agg = 'sum', sort = 'desc', order, topN = 0, other = false }) {
  const key = getter(groupBy)
  const val = metric == null ? () => 1 : getter(metric)
  const groups = new Map()
  for (const r of rows) {
    const k = key(r)
    if (k == null || k === '') continue
    const v = val(r)
    if (agg === 'avg' && (v == null || v === '')) continue // Aditya: blanks (an open ticket's resolution time, a skipped survey) don't count as zero
    const g = groups.get(k) ?? { n: 0, s: 0 }
    g.n += 1
    g.s += agg === 'rate' ? (v ? 1 : 0) : Number(v) || 0
    groups.set(k, g)
  }
  let out = [...groups].map(([name, g]) => ({
    name: String(name),
    value: agg === 'count' ? g.n : agg === 'avg' || agg === 'rate' ? g.s / g.n : g.s,
  }))
  if (topN > 0 && out.length > topN) {
    out.sort((a, b) => b.value - a.value)
    const rest = out.slice(topN)
    out = out.slice(0, topN)
    if (other && (agg === 'sum' || agg === 'count')) out.push({ name: 'Other', value: rest.reduce((s, d) => s + d.value, 0) })
  }
  if (order) out.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name))
  else if (sort === 'desc') out.sort((a, b) => (a.name === 'Other') - (b.name === 'Other') || b.value - a.value)
  else if (sort === 'asc') out.sort((a, b) => a.value - b.value)
  else if (sort === 'name') out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return out
}

export const quarterOf = (iso) => `${iso.slice(0, 4)} Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`
export const monthOf = (iso) => iso.slice(0, 7)
// Aditya: week label for chart grouping; weeks start on Monday, worked out in UTC so the date never shifts.
export const weekOf = (iso) => { const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return `w/c ${d.toISOString().slice(0, 10)}` }
// Aditya: date-range filter helpers (ISO YYYY-MM-DD strings compare correctly as text; UTC so the day never shifts).
export const inRange = (iso, { from, to } = {}) => !!iso && (!from || iso.slice(0, 10) >= from) && (!to || iso.slice(0, 10) <= to)
export const daysBefore = (iso, n) => { const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10) }
