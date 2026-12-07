// Added for Aditya: the pill-shaped filter dropdowns in each dashboard header.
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
