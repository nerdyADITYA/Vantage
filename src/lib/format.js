// Added for Aditya: one place for number formatting so tiles, tooltips and exports agree.
// Aditya: two number systems, chosen in the top bar: 'indian' (₹2.47 Cr, 12,34,567) or 'international' (₹24.70 M, 1,234,567).
// The choice is module state set by App before each render, so every formatter follows it without extra props.
let system = 'indian'
export const setNumberSystem = (s) => { system = s === 'international' ? 'international' : 'indian' }
export const locale = () => (system === 'indian' ? 'en-IN' : 'en-US')
const UNITS = { indian: [[1e7, 'Cr'], [1e5, 'L']], international: [[1e9, 'B'], [1e6, 'M']] }

// Aditya: money in the chosen units; non-breaking space ( ) so chart labels never wrap the unit onto a second line.
export function money(n) {
  const a = Math.abs(n)
  const s = n < 0 ? '-₹' : '₹'
  for (const [d, u] of UNITS[system]) if (a >= d) return `${s}${(a / d).toFixed(2)} ${u}`
  return `${s}${a.toLocaleString(locale(), { maximumFractionDigits: a < 1000 ? 2 : 0 })}`
}
// Aditya: short axis ticks (2.5Cr / 25L / 12K, or 2.5B / 25M / 12K)
export function compact(v) {
  const a = Math.abs(v)
  for (const [d, u] of UNITS[system]) if (a >= d) return `${+(v / d).toFixed(1)}${u}`
  return a >= 1e3 ? `${+(v / 1e3).toFixed(0)}K` : `${+v.toFixed(2)}`
}
// Aditya: digit grouping follows the chosen system (12,34,567 or 1,234,567).
export const num = (n) => Math.round(n).toLocaleString(locale())
export const pct = (n, d = 1) => `${(n * 100).toFixed(d)}%`
export const dec = (n, d = 1) => n.toFixed(d)
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'chart'
