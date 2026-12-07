// Added for Aditya: the pill-shaped filter dropdowns in each dashboard header.
import { useState } from 'react'
import { daysBefore } from '../lib/aggregate.js'
export default function Filter({ label, value, options, onChange, all = 'All' }) {
  return (
    <label>
      <span className="sr-only">{label}</span>
      <select className="chip-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {all && <option value="All">{all}</option>}
        {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o}</option>))}
      </select>
    </label>
  )
}

export const uniq = (rows, f) => [...new Set(rows.map(f).filter((v) => v != null && v !== ''))].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }))

const PRESETS = [['30', 'Last 30 days', 29], ['90', 'Last 90 days', 89], ['365', 'Last 12 months', 364]]
// Aditya: date range filter: presets count back from the last date in the data (sample data ends years ago), or a custom from/to.
export function DateRange({ value, onChange, min, max }) {
  const [custom, setCustom] = useState(false)
  const preset = PRESETS.find(([, , n]) => value.to === max && value.from === daysBefore(max, n))?.[0]
  const mode = custom ? 'custom' : !value.from && !value.to ? 'all' : preset ?? 'custom'
  function choose(m) {
    setCustom(m === 'custom')
    if (m === 'all') onChange({})
    else if (m !== 'custom') onChange({ from: daysBefore(max, PRESETS.find(([k]) => k === m)[2]), to: max })
  }
  return (
    <>
      <label>
        <span className="sr-only">Date range</span>
        <select className="chip-select" value={mode} onChange={(e) => choose(e.target.value)}>
          <option value="all">All dates</option>
          {PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          <option value="custom">Custom range…</option>
        </select>
      </label>
      {mode === 'custom' && (
        <span className="date-range">
          <label><span className="sr-only">From</span><input type="date" className="chip-select" min={min} max={max} value={value.from ?? ''} onChange={(e) => onChange({ ...value, from: e.target.value || undefined })} /></label>
          <span aria-hidden="true">to</span>
          <label><span className="sr-only">To</span><input type="date" className="chip-select" min={min} max={max} value={value.to ?? ''} onChange={(e) => onChange({ ...value, to: e.target.value || undefined })} /></label>
        </span>
      )}
    </>
  )
}
