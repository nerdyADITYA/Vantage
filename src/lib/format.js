// Added for Aditya: one place for number formatting so tiles, tooltips and exports agree.
// Aditya: rupees in Indian units: crore (1,00,00,000), lakh (1,00,000), otherwise Indian digit grouping (₹45,678).
export function money(n) {
  const a = Math.abs(n)
  const s = n < 0 ? '-₹' : '₹'
  // Aditya: non-breaking space ( ) so chart labels never wrap "Cr" / "L" onto a second line.
  if (a >= 1e7) return `${s}${(a / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${s}${(a / 1e5).toFixed(2)} L`
  return `${s}${a.toLocaleString('en-IN', { maximumFractionDigits: a < 1000 ? 2 : 0 })}`
}
// Aditya: Indian digit grouping (12,34,567) instead of US (1,234,567).
export const num = (n) => Math.round(n).toLocaleString('en-IN')
export const pct = (n, d = 1) => `${(n * 100).toFixed(d)}%`
export const dec = (n, d = 1) => n.toFixed(d)
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'chart'
