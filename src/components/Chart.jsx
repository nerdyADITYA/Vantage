// Added for Aditya: generic Recharts renderer plus ChartTile, the tile whose chart type, metric, grouping,
// top N, sort, colours, labels and grid the visitor can change (saved per chart in localStorage).
import { useMemo } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { aggregate } from '../lib/aggregate.js'
import { usePersisted } from '../lib/prefs.js'
import { PALETTES, useTheme } from '../store.jsx'
import Tile from './Tile.jsx'

// Aditya: chart text and lines are drawn in currentColor, with the actual colour set per tile via CSS `color`.
// Recharts' own greys (#666 text/axis, #ccc grid) ended up in PNG/JPG exports because the exporter keeps
// SVG fill/stroke as written, while it does carry `color` over. Value labels (LabelList) use the same approach.
const TICK = { fill: 'currentColor' }
const LINE = { stroke: 'currentColor' }
const TYPES = [['bar', 'Bar'], ['hbar', 'Rows'], ['line', 'Line'], ['area', 'Area'], ['pie', 'Donut']]
// Aditya: axis ticks in Indian units (Cr = crore, L = lakh, K = thousand) instead of US M/K.
const short = (v) => { const a = Math.abs(v); return a >= 1e7 ? `${+(v / 1e7).toFixed(1)}Cr` : a >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : a >= 1e3 ? `${+(v / 1e3).toFixed(0)}K` : `${+v.toFixed(2)}` }

function Tip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null
  return <div className="tt">{label ?? payload[0].name}<b>{format(payload[0].value)}</b></div>
}

export function ChartView({ type, data, colors, format, labels = true, grid = true, height = 240, yWidth = 140, domain, refY }) {
  // Added for Aditya: optional y-domain and dashed target line (used by the attendance rate chart).
  const tip = <Tooltip content={<Tip format={format} />} cursor={{ fill: 'rgba(127,127,127,.12)' }} />
  const lbl = labels && data.length <= 16
  const axisY = <YAxis tick={TICK} tickFormatter={domain ? format : short} domain={domain} width={domain ? 52 : 44} axisLine={false} tickLine={false} />
  const axisX = <XAxis tick={TICK} axisLine={LINE} dataKey="name" tickLine={false} interval="preserveStartEnd" minTickGap={8} />
  const gridEl = grid && <CartesianGrid vertical={false} stroke="currentColor" />

  if (type === 'pie') {
    return (
      <div>
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            {tip}
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none" isAnimationActive>
              {data.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="legend">
          {data.map((d, i) => <span key={d.name}><i style={{ background: colors[i % colors.length] }} />{d.name}{lbl && <b>{format(d.value)}</b>}</span>)}
        </div>
      </div>
    )
  }
  if (type === 'hbar') {
    return (
      <ResponsiveContainer width="100%" height={Math.max(height, data.length * 34)}>
        <BarChart data={data} layout="vertical" margin={{ right: 56, left: 0 }}>
          {grid && <CartesianGrid horizontal={false} stroke="currentColor" />}
          <XAxis type="number" hide />
          <YAxis type="category" tick={TICK} dataKey="name" width={yWidth} axisLine={false} tickLine={false} />
          {tip}
          <Bar dataKey="value" fill={colors[0]} radius={[0, 6, 6, 0]} barSize={14}>
            {lbl && <LabelList fill="currentColor" dataKey="value" position="right" formatter={format} />}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }
  if (type === 'line' || type === 'area') {
    const C = type === 'line' ? LineChart : AreaChart
    return (
      <ResponsiveContainer width="100%" height={height}>
        <C data={data} margin={{ top: 22, right: 16, left: 0 }}>
          {/* Aditya: when value labels show, inset the end points so their centred labels aren't clipped at the right edge or drawn over the Y axis */}
          {gridEl}{lbl && data.length <= 8 ? <XAxis tick={TICK} axisLine={LINE} dataKey="name" tickLine={false} interval="preserveStartEnd" minTickGap={8} padding={{ left: 28, right: 28 }} /> : axisX}{axisY}
          <Tooltip content={<Tip format={format} />} />
          {refY != null && <ReferenceLine y={refY} stroke="#9a94a8" strokeDasharray="5 5" />}
          {type === 'line'
            ? <Line type="monotone" dataKey="value" stroke={colors[0]} strokeWidth={3} dot={data.length <= 24 ? { r: 3, fill: colors[0] } : false}>{lbl && data.length <= 8 && <LabelList fill="currentColor" dataKey="value" position="top" formatter={format} />}</Line>
            : <Area type="monotone" dataKey="value" stroke={colors[0]} strokeWidth={3} fill={colors[0]} fillOpacity={0.18}>{lbl && data.length <= 8 && <LabelList fill="currentColor" dataKey="value" position="top" formatter={format} />}</Area>}
        </C>
      </ResponsiveContainer>
    )
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 22, right: 8, left: 0 }}>
        {gridEl}{axisX}{axisY}{tip}
        <Bar dataKey="value" fill={colors[0]} radius={[8, 8, 2, 2]} maxBarSize={56}>
          {/* Aditya: labels wider than their bar (narrow phones) switch to the short axis form so neighbours don't overlap */}
          {lbl && <LabelList dataKey="value" content={({ x, y, width, value }) => {
            const s = format(value)
            return <text x={x + width / 2} y={y - 6} textAnchor="middle" className="recharts-text recharts-label">{s.length * 7 > width + 8 && Math.abs(value) >= 1e3 ? short(value) : s}</text>
          }} />}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/**
 * rows: data rows. dims: [{ key, label, get?, order?, time? }]. metrics: [{ key, label, get?, agg?, format }].
 * defaults: { type, groupBy, metric, agg, topN, sort, palette, labels, grid }.
 */
export default function ChartTile({ id, title, sub, tone, className, rows, dims, metrics, defaults, height }) {
  const [saved, setSaved] = usePersisted(`vantage:chart:${id}`, {})
  const c = { agg: 'sum', topN: 0, sort: 'desc', palette: 'vivid', labels: true, grid: true, ...defaults, ...saved }
  const dim = dims.find((d) => d.key === c.groupBy) ?? dims[0]
  const metric = metrics.find((m) => m.key === c.metric) ?? metrics[0]
  const agg = metric.agg ?? c.agg
  const theme = useTheme()
  const colors = (PALETTES[c.palette] ?? PALETTES.vivid)[tone === 'dark' ? 'dark' : theme]
  const data = useMemo(() => aggregate(rows, {
    groupBy: dim.get ?? dim.key, metric: metric.get ?? metric.key, agg,
    order: dim.order, sort: dim.time ? 'name' : c.sort, topN: dim.time ? 0 : c.topN, other: c.type === 'pie',
  }), [rows, dim, metric, agg, c.sort, c.topN, c.type])
  const format = agg === 'count' ? (v) => Math.round(v).toLocaleString('en-IN') : metric.format // Aditya: Indian digit grouping for counts
  const set = (patch) => setSaved((s) => ({ ...s, ...patch }))
  const tableRows = data.map((d) => ({ [dim.label]: d.name, [`${metric.label}${agg === 'count' ? ' (count)' : ''}`]: +d.value.toFixed(4) }))

  const customise = (
    <div className="form">
      <div role="radiogroup" aria-label="Chart type" className="seg">
        {TYPES.map(([t, l]) => <button key={t} role="radio" aria-checked={c.type === t} onClick={() => set({ type: t })}>{l}</button>)}
      </div>
      <label>Metric<select value={metric.key} onChange={(e) => set({ metric: e.target.value })}>{metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label>
      <div className="row2">
        <label>Aggregation<select value={agg} disabled={!!metric.agg} onChange={(e) => set({ agg: e.target.value })}>
          {metric.agg ? <option value={metric.agg}>{metric.agg === 'rate' ? 'Rate' : metric.agg}</option> : [['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></label>
        <label>Top N<input type="number" min="0" max="50" value={c.topN} disabled={dim.time} onChange={(e) => set({ topN: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} /></label>
      </div>
      <label>Group by<select value={dim.key} onChange={(e) => set({ groupBy: e.target.value })}>{dims.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
      <label>Sort<select value={c.sort} disabled={dim.time || !!dim.order} onChange={(e) => set({ sort: e.target.value })}>
        <option value="desc">Highest first</option><option value="asc">Lowest first</option><option value="name">A to Z</option>
      </select></label>
      <div>Colours
        <div role="radiogroup" aria-label="Colours" className="swatches" style={{ marginTop: 4 }}>
          {Object.entries(PALETTES).map(([k, p]) => (
            <button key={k} role="radio" aria-checked={c.palette === k} aria-label={p.label} onClick={() => set({ palette: k })}>
              {p[theme].slice(0, 3).map((col) => <i key={col} style={{ background: col }} />)}
            </button>
          ))}
        </div>
      </div>
      <div className="checks">
        <label><input type="checkbox" checked={c.labels} onChange={(e) => set({ labels: e.target.checked })} />Labels</label>
        <label><input type="checkbox" checked={c.grid} onChange={(e) => set({ grid: e.target.checked })} />Grid</label>
        <button className="mi" style={{ width: 'auto', marginLeft: 'auto', padding: '0 4px', color: 'var(--clb)' }} onClick={() => setSaved({})}>Reset</button>
      </div>
    </div>
  )

  return (
    <Tile title={title} sub={sub} tone={tone} className={className} rows={tableRows} customise={customise}>
      <div style={{ marginTop: 14 }}>
        {data.length ? <ChartView type={c.type} data={data} colors={colors} format={format} labels={c.labels} grid={c.grid} height={height} /> : <p className="sub">No data for these filters.</p>}
      </div>
    </Tile>
  )
}
