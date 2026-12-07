// Added for Aditya: one dashboard that draws any extra domain (finance, inventory, marketing, support, healthcare,
// education) from its entry in domains.js, with the same tiles, filters, saved views and exports as the built-in tabs.
import { useEffect, useMemo, useState } from 'react'
import { aggregate, inRange, monthOf } from '../lib/aggregate.js'
import { num, pct } from '../lib/format.js'
import { CountUp } from '../lib/motion.jsx'
import Tile, { BarList, Insights } from '../components/Tile.jsx'
import Bento from '../components/Layout.jsx'
import ChartTile, { FillChart } from '../components/Chart.jsx'
import Filter, { DateRange, uniq } from '../components/Filters.jsx'
import { Rings } from '../components/Icons.jsx'
import { DOMAINS, monthLabel } from './domains.js'

export default function Domain({ data, domain }) {
  const cfg = DOMAINS[domain]
  const rows = data[cfg.dataset]
  const [error, setError] = useState(null)
  // Aditya: domain data is fetched on first visit, not with the rest of the app
  useEffect(() => { if (!rows) data.load(cfg.dataset).catch((e) => setError(e.message)) }, [rows, cfg.dataset, data])
  if (error) return <p className="error" role="alert" style={{ marginTop: 34 }}>{error}. Run <code>npm run data</code> and reload.</p>
  if (!rows) return <p className="sub" role="status" style={{ marginTop: 34 }}>Loading {cfg.label.toLowerCase()} data…</p>
  return <DomainView key={domain} domain={domain} cfg={cfg} all={rows} src={data.sources[cfg.dataset]} />
}

function DomainView({ domain, cfg, all, src }) {
  const [f, setF] = useState(() => Object.fromEntries(cfg.filters.map(([k]) => [k, 'All'])))
  const [pick, setPick] = useState(null) // filter set by clicking a bar, slice or point in a chart
  const [range, setRange] = useState({})
  const bounds = useMemo(() => { if (!cfg.date) return []; const d = uniq(all, (r) => r[cfg.date]?.slice(0, 10)); return [d[0], d[d.length - 1]] }, [all, cfg.date])
  const rows = useMemo(() => all.filter((r) => cfg.filters.every(([k]) => f[k] === 'All' || String(r[k]) === f[k])
    && (!cfg.date || inRange(r[cfg.date], range)) && (!pick || pick.match(r))), [all, cfg, f, range, pick])

  const h = cfg.hero
  const k = useMemo(() => {
    const s = h.series
    // the hero chart: a monthly trend for dated data, otherwise the grouping the config names
    const series = cfg.date && !s.groupBy
      ? aggregate(rows, { groupBy: (r) => (r[cfg.date] ? monthOf(r[cfg.date]) : null), metric: s.metric, agg: s.agg ?? 'sum', sort: 'name' }).map((d) => ({ ...d, ym: d.name, name: monthLabel(d.name) }))
      : aggregate(rows, { groupBy: s.groupBy, metric: s.metric, agg: s.agg ?? 'sum' })
    const [prev, last] = cfg.date ? series.slice(-2) : []
    // Aditya: rates (pass rate) change in percentage points; amounts and counts in percent
    const delta = !prev || !last ? null : h.points ? last.value - prev.value : prev.value ? last.value / prev.value - 1 : null
    return { value: h.value(rows), series, delta, last, prev }
  }, [rows, cfg, h])
  const good = k.delta != null && (k.delta >= 0) === (h.upIsGood !== false) // a rise in costs or tickets shows red

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{cfg.title}</h1>
          <p>{src.name} · {num(rows.length)} {cfg.noun} {src.kind !== 'real' && <span className="badge">{src.kind === 'imported' ? 'Your data' : 'Sample data'}</span>}</p>
        </div>
        <div className="filters">
          {cfg.filters.map(([key, label, allLabel]) => <Filter key={key} label={label} value={f[key]} all={allLabel} options={uniq(all, (r) => r[key])} onChange={(v) => setF({ ...f, [key]: v })} />)}
          {cfg.date && <DateRange value={range} onChange={setRange} min={bounds[0]} max={bounds[1]} />}
        </div>
      </div>

      <Insights items={rows.length ? cfg.insights(rows) : []} />
      <Bento tab={domain} datasets={[cfg.dataset]} pick={pick} onClearPick={() => setPick(null)} pickRows={rows}>
        <Tile key="hero" title={h.title} tone="hero" className="c2 r2" rows={k.series.map((d) => ({ [cfg.date ? 'Month' : 'Group']: d.name, [h.title]: +d.value.toFixed(4) }))}>
          <Rings />
          <div className="huge"><CountUp value={k.value} format={h.format} /></div>
          {k.delta != null && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 15 }}>
              {/* Aditya: the arrow is the direction, the colour whether that's good, and the words say which (▲ 0.2% more spend) */}
              <span className={`delta ${h.upIsGood === null ? 'neutral' : good ? 'up' : 'down'}`} style={{ fontSize: 15 }}>{k.delta >= 0 ? '▲' : '▼'} {h.points ? `${(Math.abs(k.delta) * 100).toFixed(1)} pts` : pct(Math.abs(k.delta))}{h.words && ` ${h.words[k.delta >= 0 ? 0 : 1]}`}</span>
              <span style={{ opacity: 0.85 }}>in {k.last.name} vs {k.prev.name}</span>
            </div>
          )}
          {/* Aditya: the trend chart fills the card's spare height instead of leaving a gap above the stat boxes */}
          {k.series.length > 0 && <FillChart type={h.series.type ?? 'area'} data={k.series} colors={['#ffffff']} format={h.format} labels={false} grid={false} tickFormat={h.points ? (v) => pct(v, 0) : undefined} />}
          <div className="stat-boxes" style={{ marginTop: 18 }}>
            {h.stats(rows).map(([label, value]) => <div key={label}><small>{label}</small><b>{value}</b></div>)}
          </div>
        </Tile>

        {cfg.tiles.map((t) => {
          const bars = t.bars(rows)
          return (
            <Tile key={t.key} title={t.title} tone={t.tone} rows={bars.map((d) => ({ Group: d.name, Value: +d.value.toFixed(4) }))}>
              <div className="big">{t.big(rows)}</div>
              <div className="sub">{t.sub(rows)}</div>
              <BarList items={bars} color={t.tone === 'warm' ? 'var(--wmb)' : 'var(--clb)'} format={t.format} />
            </Tile>
          )
        })}

        {cfg.charts.map((c) => <ChartTile key={c.id} id={c.id} title={c.title} sub={c.sub} tone={c.tone} className={c.className} rows={rows} dims={cfg.dims} metrics={cfg.metrics} onPick={setPick} defaults={c.defaults} height={c.height} />)}
      </Bento>
    </>
  )
}
