// Added for Aditya: the bento tile — title, takeaway, optional customise panel and the export menu
// (PNG / JPG / copy image, plus CSV / XLSX of the numbers behind it).
import { useEffect, useRef, useState } from 'react'
import { canCopyImage, copyImage, exportImage, exportRows } from '../lib/files.js'
import { Download, Sliders } from './Icons.jsx'
import { locale } from '../lib/format.js'

export default function Tile({ title, sub, tone = '', className = '', rows, customise, children, style }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(null) // 'export' | 'customise' | null
  const [status, setStatus] = useState('')
  const [table, setTable] = useState(false) // Aditya: show the numbers behind the tile instead of its chart

  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(null) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [open])

  const run = (fn, done) => async () => {
    setOpen(null)
    try { await fn(); if (done) { setStatus(done); setTimeout(() => setStatus(''), 2000) } } catch (e) { setStatus(`Export failed: ${e.message}`) }
  }

  return (
    <section ref={ref} className={`tile ${tone} ${className}`} style={style} aria-label={title}>
      <div className="tile-head">
        <div>
          <h2 className="k" style={{ margin: 0 }}>{title}</h2>
          {sub && <div className="sub">{sub}</div>}
        </div>
        <div data-no-export="" style={{ display: 'flex', gap: 6 }}>
          {customise && (
            <button className="icon-btn" aria-label={`Customise ${title}`} aria-expanded={open === 'customise'} onClick={() => setOpen(open === 'customise' ? null : 'customise')}><Sliders /></button>
          )}
          <button className="icon-btn" aria-label={`Export ${title}`} aria-expanded={open === 'export'} onClick={() => setOpen(open === 'export' ? null : 'export')}><Download /></button>
        </div>
      </div>
      {open === 'export' && (
        <div className="pop" role="menu" aria-label="Export" data-no-export="">
          <button role="menuitem" className="mi" onClick={run(() => exportImage(ref.current, 'png', title))}>Download PNG</button>
          <button role="menuitem" className="mi" onClick={run(() => exportImage(ref.current, 'jpg', title))}>Download JPG</button>
          {canCopyImage() && <button role="menuitem" className="mi" onClick={run(() => copyImage(ref.current), 'Image copied')}>Copy image</button>}
          {rows?.length > 0 && (<>
            <hr />
            <button role="menuitem" className="mi" onClick={() => { setTable(!table); setOpen(null) }}>{table ? 'Back to chart' : 'View as table'}</button>
            <button role="menuitem" className="mi" onClick={run(() => exportRows(rows, title, 'csv'))}>Export data as CSV</button>
            <button role="menuitem" className="mi" onClick={run(() => exportRows(rows, title, 'xlsx'))}>Export data as XLSX</button>
          </>)}
          <p className="note">Images are 2× resolution and include the title.</p>
        </div>
      )}
      {open === 'customise' && <div className="pop" data-no-export="" style={{ width: 280 }}>{customise}</div>}
      {status && <div role="status" data-no-export="" className="sub" style={{ position: 'absolute', bottom: 8, right: 20 }}>{status}</div>}
      {table && rows?.length > 0 ? (
        <RowsTable rows={rows} />
      ) : children}
    </section>
  )
}

// Aditya: the numbers-as-a-table view, shared by "View as table" and the chart drill-down list (first 500 rows).
export function RowsTable({ rows, limit = 500 }) {
  const cols = [...new Set(rows.slice(0, 50).flatMap(Object.keys))]
  const cell = (v) => (typeof v === 'number' ? v.toLocaleString(locale(), { maximumFractionDigits: 4 }) : v != null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''))
  return (
    <div className="tile-table">
      <table className="tbl">
        <thead><tr>{cols.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.slice(0, limit).map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{cell(r[c])}</td>)}</tr>)}</tbody>
      </table>
      {rows.length > limit && <p className="sub">Showing the first {limit} of {rows.length.toLocaleString(locale())} rows. Export as CSV for all of them.</p>}
    </div>
  )
}

// Aditya: the written takeaways above each dashboard
export function Insights({ items }) {
  if (!items.length) return null
  return <ul className="insights" aria-label="Key takeaways">{items.map((t) => <li key={t}>{t}</li>)}</ul>
}

/** Horizontal bar list used inside warm / cool tiles. */
export function BarList({ items, color, format }) {
  const max = Math.max(...items.map((d) => Math.abs(d.value)), 1e-9)
  return (
    <div className="bars">
      {items.map((d) => (
        <div key={d.name}>
          <div className="row"><span>{d.name}</span><b>{format(d.value)}</b></div>
          <div className="trk"><i style={{ width: `${Math.max(0, (d.value / max) * 100)}%`, background: color }} /></div>
        </div>
      ))}
    </div>
  )
}
