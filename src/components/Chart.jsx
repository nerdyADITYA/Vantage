// Added for Aditya: generic Recharts renderer plus ChartTile, the tile whose chart type, metric, grouping,
// top N, sort, colours, labels and grid the visitor can change (saved per chart in localStorage).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, useActiveTooltipLabel, XAxis, YAxis } from 'recharts'
import { aggregate } from '../lib/aggregate.js'
import { compact as short, num } from '../lib/format.js' // Aditya: axis units and counts follow the Settings number system
import { usePersisted } from '../lib/prefs.js'
import { PALETTES, useTheme } from '../store.jsx'
import Tile from './Tile.jsx'

// Aditya: chart text and lines are drawn in currentColor, with the actual colour set per tile via CSS `color`.
// Recharts' own greys (#666 text/axis, #ccc grid) ended up in PNG/JPG exports because the exporter keeps
// SVG fill/stroke as written, while it does carry `color` over. Value labels (LabelList) use the same approach.
const TICK = { fill: 'currentColor' }
const LINE = { stroke: 'currentColor' }
const TYPES = [['bar', 'Bar'], ['hbar', 'Rows'], ['line', 'Line'], ['area', 'Area'], ['pie', 'Donut']]

// Aditya: lists every series (a chart can now compare two figures), each in its own format.
function Tip({ active, payload, label, format, series }) {
  if (!active || !payload?.length) return null
  if (!series) return <div className="tt">{label ?? payload[0].name}<b>{format(payload[0].value)}</b></div>
  return <div className="tt">{label}{payload.map((p, i) => <span key={p.dataKey} style={{ display: 'block' }}>{series[i].label}: <b>{series[i].format(p.value)}</b></span>)}</div>
}

const KIND = { bar: 'Bar chart', hbar: 'Bar chart', line: 'Line chart', area: 'Area chart', pie: 'Donut chart' }
/** Aditya: one-sentence text version of a chart for screen readers (first 8 values, then how many more). */
export function describe(type, data, format, series) {
  const val = (d) => (series ? `${format(d.value)} ${series[0].label}, ${series[1].format(d.value2 ?? 0)} ${series[1].label}` : format(d.value))
  const shown = data.slice(0, 8).map((d) => `${d.name}: ${val(d)}`).join('; ')
  return `${KIND[type] ?? 'Chart'}, ${data.length} item${data.length === 1 ? '' : 's'}. ${shown}${data.length > 8 ? `; and ${data.length - 8} more` : ''}.`
}

// Aditya: Recharts moves its tooltip with the arrow keys; this remembers which point that is so Enter can pick it.
function TrackActive({ into }) { into.current = useActiveTooltipLabel(); return null }

// Aditya: wraps every chart with a screen-reader summary, and lets Enter on a keyboard-focused chart do what a click does.
// Aditya: `tickFormat` overrides the y-axis labels (a pass-rate trend shows 75% instead of 0.75)
export function ChartView(props) {
  const active = useRef(null)
  const { type, data, format, series, onPick } = props
  return (
    <figure style={{ margin: 0 }} onKeyDown={onPick && ((e) => { if (e.key === 'Enter' && active.current != null) onPick(String(active.current)) })}>
      <ChartBody {...props} track={<TrackActive into={active} />} />
      <figcaption className="sr-only">{describe(type, data, format, series && type !== 'pie' ? series : null)}{onPick ? ' Use the arrow keys to move between values and Enter to filter the page by one.' : ''}</figcaption>
    </figure>
  )
}

// Aditya: a chart that grows to fill the spare height of a flex-column tile (the two-row hero cards were left with a
// big empty gap under a fixed 190 px chart). The chart sits in an absolutely positioned layer, so its own height
// never feeds back into the tile's size; on one-column phone layouts the box simply stays at `min`.
export function FillChart({ min = 190, ...props }) {
  const box = useRef(null)
  const [h, setH] = useState(min)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setH(Math.max(min, Math.floor(e.contentRect.height))))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [min])
  return <div ref={box} style={{ flex: '1 1 0', minHeight: min, position: 'relative', marginTop: 18 }}><div style={{ position: 'absolute', inset: 0 }}><ChartView {...props} height={h} /></div></div>
}

// Aditya: `series` ([{ label, format }] x2) draws value and value2 side by side; `onPick(name)` makes marks clickable.
function ChartBody({ type, data, colors, format, labels = true, grid = true, height = 240, yWidth = 140, domain, refY, series, onPick, track, tickFormat }) {
  // Added for Aditya: optional y-domain and dashed target line (used by the attendance rate chart).
  const tip = <Tooltip content={<Tip format={format} series={series} />} cursor={{ fill: 'rgba(127,127,127,.12)' }} />
  const two = !!series && type !== 'pie'
  const pick = onPick && ((d) => { const n = d?.payload?.name ?? d?.name; if (n != null && n !== 'Other') onPick(n) })
  const pointer = onPick ? { cursor: 'pointer' } : undefined
  const legend2 = two && <div className="legend" style={{ marginTop: 6 }}>{series.map((s, i) => <span key={s.label}><i style={{ background: colors[i] }} />{s.label}</span>)}</div>
  const lbl = labels && data.length <= 16
  const axisY = <YAxis tick={TICK} tickFormatter={tickFormat ?? (domain ? format : short)} domain={domain} width={domain ? 52 : 44} axisLine={false} tickLine={false} />
  const axisX = <XAxis tick={TICK} axisLine={LINE} dataKey="name" tickLine={false} interval="preserveStartEnd" minTickGap={8} />
  const gridEl = grid && <CartesianGrid vertical={false} stroke="currentColor" />

  if (type === 'pie') {
    return (
      <div>
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            {tip}{track}
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="none" isAnimationActive onClick={pick} style={pointer}>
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
      <div>
      <ResponsiveContainer width="100%" height={Math.max(height, data.length * (two ? 48 : 34))}>
        <BarChart data={data} layout="vertical" margin={{ right: 56, left: 0 }}>
          {grid && <CartesianGrid horizontal={false} stroke="currentColor" />}
          <XAxis type="number" hide />{track}
          <YAxis type="category" tick={TICK} dataKey="name" width={yWidth} axisLine={false} tickLine={false} />
          {tip}
          <Bar dataKey="value" fill={colors[0]} radius={[0, 6, 6, 0]} barSize={14} onClick={pick} style={pointer}>
            {lbl && <LabelList fill="currentColor" dataKey="value" position="right" formatter={format} />}
          </Bar>
          {two && <Bar dataKey="value2" fill={colors[1]} radius={[0, 6, 6, 0]} barSize={14} onClick={pick} style={pointer}>
            {lbl && <LabelList fill="currentColor" dataKey="value2" position="right" formatter={series[1].format} />}
          </Bar>}
        </BarChart>
      </ResponsiveContainer>
      {legend2}
      </div>
    )
  }
  if (type === 'line' || type === 'area') {
    const C = type === 'line' ? LineChart : AreaChart
    const L = type === 'line' ? Line : Area
    return (
      <div>
      <ResponsiveContainer width="100%" height={height}>
        <C data={data} margin={{ top: 22, right: 16, left: 0 }} onClick={onPick && ((st) => st?.activeLabel != null && onPick(String(st.activeLabel)))} style={pointer}>
          {/* Aditya: when value labels show, inset the end points so their centred labels aren't clipped at the right edge or drawn over the Y axis */}
          {track}{gridEl}{lbl && data.length <= 8 ? <XAxis tick={TICK} axisLine={LINE} dataKey="name" tickLine={false} interval="preserveStartEnd" minTickGap={8} padding={{ left: 28, right: 28 }} /> : axisX}{axisY}
          <Tooltip content={<Tip format={format} />} />
          {refY != null && <ReferenceLine y={refY} stroke="#9a94a8" strokeDasharray="5 5" />}
          {type === 'line'
            ? <Line type="monotone" dataKey="value" stroke={colors[0]} strokeWidth={3} dot={data.length <= 24 ? { r: 3, fill: colors[0] } : false}>{lbl && data.length <= 8 && <LabelList fill="currentColor" dataKey="value" position="top" formatter={format} />}</Line>
            : <Area type="monotone" dataKey="value" stroke={colors[0]} strokeWidth={3} fill={colors[0]} fillOpacity={0.18}>{lbl && data.length <= 8 && <LabelList fill="currentColor" dataKey="value" position="top" formatter={format} />}</Area>}
          {two && <L type="monotone" dataKey="value2" stroke={colors[1]} strokeWidth={3} fill={colors[1]} fillOpacity={0.12} dot={type === 'line' && data.length <= 24 ? { r: 3, fill: colors[1] } : false}>{lbl && data.length <= 8 && <LabelList fill="currentColor" dataKey="value2" position="top" formatter={series[1].format} />}</L>}
        </C>
      </ResponsiveContainer>
      {legend2}
      </div>
    )
  }
  const barLabel = (fmt) => ({ x, y, width, value }) => {
    const s = fmt(value)
    return <text x={x + width / 2} y={y - 6} textAnchor="middle" className="recharts-text recharts-label">{s.length * 7 > width + 8 && Math.abs(value) >= 1e3 ? short(value) : s}</text>
  }
  return (
    <div>
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 22, right: 8, left: 0 }}>
        {gridEl}{axisX}{axisY}{tip}{track}
        <Bar dataKey="value" fill={colors[0]} radius={[8, 8, 2, 2]} maxBarSize={56} onClick={pick} style={pointer}>
          {/* Aditya: labels wider than their bar (narrow phones) switch to the short axis form so neighbours don't overlap */}
          {lbl && <LabelList dataKey="value" content={barLabel(format)} />}
        </Bar>
        {two && <Bar dataKey="value2" fill={colors[1]} radius={[8, 8, 2, 2]} maxBarSize={56} onClick={pick} style={pointer}>
          {lbl && <LabelList dataKey="value2" content={barLabel(series[1].format)} />}
        </Bar>}
      </BarChart>
    </ResponsiveContainer>
    {legend2}
    </div>
  )
}

/**
 * rows: data rows. dims: [{ key, label, get?, order?, time? }]. metrics: [{ key, label, get?, agg?, format }].
 * defaults: { type, groupBy, metric, agg, topN, sort, palette, labels, grid }.
 */
// Aditya: onPick({ label, value, match }) reports a clicked bar/slice/point so the page can filter on it;
// saved settings may also hold a custom title and a second metric (metric2) to compare.
export default function ChartTile({ id, title, sub, tone, className, rows, dims, metrics, defaults, height, onPick }) {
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
  const format = agg === 'count' ? num : metric.format // Aditya: counts grouped in the chosen number system
  const metric2 = c.type !== 'pie' ? metrics.find((m) => m.key === c.metric2 && m.key !== metric.key) : null
  const agg2 = metric2 ? metric2.agg ?? c.agg : null
  const format2 = agg2 === 'count' ? num : metric2?.format
  const data2 = useMemo(() => {
    if (!metric2) return data
    const m = new Map(aggregate(rows, { groupBy: dim.get ?? dim.key, metric: metric2.get ?? metric2.key, agg: agg2, sort: 'none' }).map((d) => [d.name, d.value]))
    return data.map((d) => ({ ...d, value2: m.get(d.name) ?? 0 }))
  }, [data, rows, dim, metric2, agg2])
  const series = metric2 && [{ label: metric.label, format }, { label: metric2.label, format: format2 }]
  const shownTitle = c.title?.trim() || title
  const pick = onPick && ((name) => { const get = dim.get ?? ((r) => r[dim.key]); onPick({ label: dim.label, value: name, match: (r) => String(get(r)) === name }) })
  const set = (patch) => setSaved((s) => ({ ...s, ...patch }))
  const tableRows = data2.map((d) => ({ [dim.label]: d.name, [`${metric.label}${agg === 'count' ? ' (count)' : ''}`]: +d.value.toFixed(4), ...(metric2 && { [metric2.label]: +d.value2.toFixed(4) }) }))

  const customise = (
    <div className="form">
      <label>Title<input value={c.title ?? ''} placeholder={title} maxLength={60} onChange={(e) => set({ title: e.target.value })} /></label>
      <div role="radiogroup" aria-label="Chart type" className="seg">
        {TYPES.map(([t, l]) => <button key={t} role="radio" aria-checked={c.type === t} onClick={() => set({ type: t })}>{l}</button>)}
      </div>
      <div className="row2">
        <label>Aggregation<select value={agg} disabled={!!metric.agg} onChange={(e) => set({ agg: e.target.value })}>
          {metric.agg ? <option value={metric.agg}>{metric.agg === 'rate' ? 'Rate' : metric.agg}</option> : [['sum', 'Sum'], ['avg', 'Average'], ['count', 'Count']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></label>
        <label>Top N<input type="number" min="0" max="50" value={c.topN} disabled={dim.time} onChange={(e) => set({ topN: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} /></label>
      </div>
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
    <Tile title={shownTitle} sub={sub} tone={tone} className={className} rows={tableRows} customise={customise}>
      {/* Aditya: the main choices sit on the chart as a sentence ("Revenue by State vs Profit") so people can see the
          chart can be changed; the rest of the options stay behind the sliders button. Left out of exported images. */}
      <div className="chart-controls" data-no-export="">
        <select aria-label={`Metric for ${shownTitle}`} value={metric.key} onChange={(e) => set({ metric: e.target.value })}>{metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
        <span>by</span>
        <select aria-label={`Group ${shownTitle} by`} value={dim.key} onChange={(e) => set({ groupBy: e.target.value })}>{dims.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select>
        {c.type !== 'pie' && (<>
          <span>vs</span>
          <select aria-label={`Compare ${shownTitle} with`} value={metric2?.key ?? ''} onChange={(e) => set({ metric2: e.target.value })}>
            <option value="">—</option>{metrics.filter((m) => m.key !== metric.key).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select>
        </>)}
      </div>
      <div style={{ marginTop: 10 }}>
        {data.length ? <ChartView type={c.type} data={data2} colors={colors} format={format} labels={c.labels} grid={c.grid} height={height} series={series} onPick={pick} /> : <p className="sub">No data for these filters.</p>}
      </div>
    </Tile>
  )
}
