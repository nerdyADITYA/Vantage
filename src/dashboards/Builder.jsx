// Added for Aditya: Chart builder — import an Excel/CSV file, then either chart it freely or map it onto
// one of the built-in dashboards. Everything stays in this browser (IndexedDB).
import { useMemo, useRef, useState } from 'react'
import { ACCEPT, coerce, combineFiles, downloadTemplate, inferType, matchColumn, parseSpreadsheet } from '../lib/files.js'
import { usePersisted } from '../lib/prefs.js'
import { locale, num } from '../lib/format.js'
import { monthOf, quarterOf, weekOf } from '../lib/aggregate.js'
import { SCHEMAS } from '../store.jsx'
import Tile from '../components/Tile.jsx'
import Bento from '../components/Layout.jsx'
import ChartTile from '../components/Chart.jsx'
import { Upload } from '../components/Icons.jsx'

// Aditya: date grouping for custom charts (dates are YYYY-MM-DD strings).
const DATE_GROUPS = [['month', monthOf], ['day', (iso) => iso.slice(0, 10)], ['week', weekOf], ['quarter', quarterOf], ['year', (iso) => iso.slice(0, 4)]]
const fmtNum = (v) => (Math.abs(v) >= 1000 ? num(v) : +v.toFixed(2)).toLocaleString(locale()) // Aditya: grouping follows the Settings number system

export default function Builder({ data }) {
  const input = useRef(null)
  const [file, setFile] = useState(null) // { name, sheets }
  const [sheet, setSheet] = useState(0)
  const [dest, setDest] = useState('custom')
  const [types, setTypes] = useState({})
  const [map, setMap] = useState({})
  const [msg, setMsg] = useState(null) // { kind: 'error' | 'ok', text }
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [pick, setPick] = useState(null) // Aditya: filter set by clicking a bar, slice or point in a chart
  // Aditya: column choices from earlier imports ({ [dashboard]: { field: column }, types: { column: type } }), reused when the names match
  const [remembered, setRemembered] = usePersisted('vantage:mappings', {})

  const rows = file?.sheets[sheet]?.rows ?? []
  const columns = useMemo(() => [...new Set(rows.slice(0, 50).flatMap(Object.keys))], [rows])
  const inferred = useMemo(() => Object.fromEntries(columns.map((c) => [c, inferType(rows.map((r) => r[c]))])), [columns, rows])
  const colType = (c) => types[c] ?? remembered.types?.[c] ?? inferred[c]
  const fields = dest === 'custom' ? [] : SCHEMAS[dest].fields
  // Auto-match each schema field to a file column by key or label, ignoring case and punctuation.
  const known = (key) => { const c = remembered[dest]?.[key]; return c && columns.includes(c) ? c : null }
  const colFor = (key, label) => map[key] ?? known(key) ?? matchColumn(columns, key, label) // Aditya: matchColumn moved to files.js so it can be tested
  const reused = dest !== 'custom' && fields.some(([key]) => map[key] == null && known(key))
  const missing = fields.filter(([key, label, , req]) => req && !colFor(key, label)).map(([, label]) => label)
  const step = !file ? 1 : msg?.kind === 'ok' ? 3 : 2

  // Aditya: takes one or more files; several are offered combined as well as one by one
  async function open(list) {
    const fs = [...(list ?? [])]
    if (!fs.length) return
    setBusy(true); setMsg(null)
    try {
      const parsed = []
      for (const f of fs) {
        const sheets = await parseSpreadsheet(f).catch((e) => { throw new Error(fs.length > 1 ? `${f.name}: ${e.message}` : e.message) })
        if (sheets.length) parsed.push({ name: f.name, sheets })
      }
      if (!parsed.length) throw new Error(fs.length > 1 ? 'None of those files has rows we could read.' : 'That file has no rows we could read.')
      setFile(combineFiles(parsed)); setSheet(0); setTypes({}); setMap({})
    } catch (e) { setMsg({ kind: 'error', text: e.message }) } finally { setBusy(false); if (input.current) input.current.value = '' }
  }

  async function apply() {
    if (dest === 'custom') {
      const cols = columns.map((c) => ({ key: c, type: colType(c) }))
      const out = rows.map((r) => Object.fromEntries(cols.map(({ key, type }) => [key, coerce(r[key], type)])))
      await data.setCustom({ name: file.name, columns: cols, rows: out, charts: [`custom-${Date.now()}`] })
      setRemembered((r) => ({ ...r, types: { ...r.types, ...Object.fromEntries(cols.map((c) => [c.key, c.type])) } }))
      setPick(null) // Aditya: a chart-click filter from the previous file would match nothing in the new one
      setMsg({ kind: 'ok', text: `${num(out.length)} rows from ${file.name} are ready to chart below.` })
    } else {
      const req = fields.filter((fd) => fd[3]).map((fd) => fd[0])
      const out = rows.map((r) => Object.fromEntries(fields.map(([key, label, type]) => { const c = colFor(key, label); return [key, c ? coerce(r[c], type) : null] })))
        .filter((r) => req.every((key) => r[key] != null))
      if (!out.length) return setMsg({ kind: 'error', text: 'No row has all the required columns filled in. Check the mapping.' })
      await data.replaceDataset(dest, out, file.name)
      setRemembered((r) => ({ ...r, [dest]: Object.fromEntries(fields.map(([key, label]) => [key, colFor(key, label)])) }))
      const skipped = rows.length - out.length
      setMsg({ kind: 'ok', text: `${SCHEMAS[dest].label} now shows ${num(out.length)} rows from ${file.name}.${skipped ? ` ${num(skipped)} rows were skipped because a required value was empty.` : ''}` })
    }
  }

  const custom = data.custom
  // Aditya: date columns can be grouped by month (the default), day, week, quarter or year.
  const dims = custom ? custom.columns.filter((c) => c.type !== 'number' || new Set(custom.rows.map((r) => r[c.key])).size <= 30).flatMap((c) => (c.type === 'date'
    ? DATE_GROUPS.map(([g, get]) => ({ key: g === 'month' ? c.key : `${c.key}:${g}`, label: `${c.key} (${g})`, get: (r) => (r[c.key] ? get(r[c.key]) : null), time: true }))
    : [{ key: c.key, label: c.key }])) : []
  const metrics = custom ? [{ key: '__rows', label: 'Row count', get: () => 1, agg: 'sum', format: num },
    ...custom.columns.filter((c) => c.type === 'number').map((c) => ({ key: c.key, label: c.key, format: fmtNum }))] : []
  const setCharts = (charts) => data.setCustom({ ...custom, charts })

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Chart builder</h1>
          <p>Bring your own Excel or CSV file. It never leaves this browser.</p>
        </div>
        {data.hasImports && <div className="filters"><button className="btn ghost" onClick={() => { data.restoreSamples(); setMsg(null); setPick(null) }}>Restore sample data</button></div>}
      </div>

      {/* Aditya: Bento adds drag/resize/hide layout editing and saved views for this tab */}
      <Bento tab="builder" custom pick={pick} onClearPick={() => setPick(null)} pickRows={pick && custom ? custom.rows.filter(pick.match) : null}>
        <Tile key="import-a-spreadsheet" title="Import a spreadsheet" tone="hero" className="c2">
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files) }}
            style={{ marginTop: 16, padding: '28px 20px', borderRadius: 18, border: '2px dashed rgba(255,255,255,.5)', background: over ? 'rgba(255,255,255,.14)' : 'transparent', textAlign: 'center' }}
          >
            <Upload />
            <p style={{ margin: '8px 0 14px', fontSize: 15 }}>{busy ? 'Reading your file…' : file ? `${file.name} · ${num(rows.length)} rows` : 'Drop one or more .xlsx, .xls or .csv files here'}</p>
            <input ref={input} type="file" accept={ACCEPT} multiple className="sr-only" id="import-file" onChange={(e) => open(e.target.files)} />
            <label htmlFor="import-file" className="btn ink" style={{ cursor: 'pointer' }}>Choose files</label>
            <p style={{ margin: '12px 0 0', fontSize: 13, opacity: 0.8 }}>Up to 20 MB and 200,000 rows. The first row must hold the column names.</p>
          </div>
          {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error' : ''} style={{ marginTop: 12, fontWeight: 600 }}>{msg.text}</p>}
        </Tile>

        {/* Aditya: one template per dashboard, the extra domains included (their sample rows load on demand) */}
        <Tile key="templates" title="Templates" tone="warm" sub="Fill one in to replace a dashboard's data">
          <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
            {Object.entries(SCHEMAS).map(([k, s]) => (
              <button key={k} className="btn ghost" style={{ justifyContent: 'flex-start' }} onClick={async () => { try { await downloadTemplate(s.label, s.fields, data.samples[k] ?? await data.load(k)) } catch (e) { setMsg({ kind: 'error', text: e.message }) } }}>{s.label}.xlsx</button>
            ))}
          </div>
        </Tile>

        <Tile key="steps" title="Steps" tone="cool">
          <ol style={{ margin: '14px 0 0', paddingLeft: 20, display: 'grid', gap: 10, fontSize: 15 }}>
            {['Choose a file', 'Pick where it goes and check the columns', 'Look at your charts'].map((t, i) => (
              <li key={t} style={{ fontWeight: step === i + 1 ? 800 : 500, opacity: step > i + 1 ? 0.6 : 1 }}>{step > i + 1 ? '✓ ' : ''}{t}</li>
            ))}
          </ol>
        </Tile>

        {file && (
          <Tile key="columns" title="Columns" sub={`${file.name} · ${num(rows.length)} rows${file.sheets[sheet]?.truncated ? ' (only the first 200,000 were read)' : ''}`} className="full">
            <div className="form" style={{ maxWidth: 'none', display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 14 }}>
              {file.sheets.length > 1 && (
                <label>Sheet<select value={sheet} onChange={(e) => { setSheet(Number(e.target.value)); setTypes({}); setMap({}) }}>{file.sheets.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}</select></label>
              )}
              <label>Use this data for<select value={dest} onChange={(e) => { setDest(e.target.value); setMsg(null) }}>
                <option value="custom">My own charts (below)</option>
                {Object.entries(SCHEMAS).map(([k, s]) => <option key={k} value={k}>Replace: {s.label}</option>)}
              </select></label>
            </div>
            <div className="scroll-x" style={{ marginTop: 14 }}>
              {dest === 'custom' ? (
                <table className="tbl">
                  <thead><tr><th>Column</th><th>Type</th><th>Examples</th></tr></thead>
                  <tbody>{columns.map((c) => (
                    <tr key={c}>
                      <td><b>{c}</b></td>
                      <td><select aria-label={`Type of ${c}`} value={colType(c)} onChange={(e) => setTypes({ ...types, [c]: e.target.value })}>
                        <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option>
                      </select></td>
                      <td style={{ color: 'var(--mu)' }}>{rows.slice(0, 3).map((r) => String(r[c] ?? '')).join(' · ')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : (
                <table className="tbl">
                  <thead><tr><th>Dashboard field</th><th>Column in your file</th></tr></thead>
                  <tbody>{fields.map(([key, label, , req]) => (
                    <tr key={key}>
                      <td><b>{label}</b>{req && <span style={{ color: 'var(--mu)' }}> · required</span>}</td>
                      <td><select aria-label={`Column for ${label}`} value={colFor(key, label)} onChange={(e) => setMap({ ...map, [key]: e.target.value })}>
                        <option value="">— not in my file —</option>
                        {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select></td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
            {reused && <p className="sub">Columns are pre-filled from your last import into {SCHEMAS[dest].label}. Change any that don't fit.</p>}
            {missing.length > 0 && <p className="error">Pick a column for: {missing.join(', ')}.</p>}
            <div style={{ marginTop: 14 }}><button className="btn ink" disabled={!rows.length || missing.length > 0} onClick={apply}>{dest === 'custom' ? 'Build charts' : `Replace ${SCHEMAS[dest].label} data`}</button></div>
          </Tile>
        )}

        {custom && dims.length > 0 && custom.charts.map((id, i) => (
          <ChartTile key={id} id={id} title={`${custom.name} · chart ${i + 1}`} sub="Use the sliders to change it" className="c2" rows={pick ? custom.rows.filter(pick.match) : custom.rows} dims={dims} metrics={metrics} onPick={setPick}
            defaults={{ type: dims[0].time ? 'line' : 'bar', groupBy: dims[0].key, metric: metrics[1]?.key ?? '__rows', topN: dims[0].time ? 0 : 10, palette: 'plum' }} height={240} />
        ))}
        {custom && (
          <div className="full" data-no-export="" style={{ display: 'flex', gap: 10 }}>
            {dims.length > 0 ? <button className="btn" onClick={() => setCharts([...custom.charts, `custom-${Date.now()}`])}>Add chart</button>
              : <p className="error">This file needs at least one text or date column to group by.</p>}
            {custom.charts.length > 1 && <button className="btn ghost" onClick={() => setCharts(custom.charts.slice(0, -1))}>Remove last chart</button>}
          </div>
        )}
      </Bento>
    </>
  )
}
