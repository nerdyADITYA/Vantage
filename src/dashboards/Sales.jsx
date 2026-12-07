// Added for Aditya: Sales dashboard (Plum Bento layout from the chosen design).
import { useMemo, useState } from 'react'
import { aggregate, distinct, inRange, monthOf, quarterOf, sum } from '../lib/aggregate.js'
import { money, num, pct } from '../lib/format.js'
import { CountUp } from '../lib/motion.jsx'
import Tile, { BarList, Insights } from '../components/Tile.jsx'
import Bento from '../components/Layout.jsx'
import ChartTile, { FillChart } from '../components/Chart.jsx'
import Filter, { DateRange, uniq } from '../components/Filters.jsx'
import { salesInsights } from '../lib/insights.js'
import { Rings } from '../components/Icons.jsx'

const year = (r) => r.date?.slice(0, 4)
const DIMS = [
  { key: 'segment', label: 'Segment' }, { key: 'region', label: 'Region' }, { key: 'category', label: 'Category' },
  { key: 'subCategory', label: 'Sub-category' }, { key: 'state', label: 'State' }, { key: 'shipMode', label: 'Ship mode' },
  { key: 'product', label: 'Product' },
  { key: 'year', label: 'Year', get: year, time: true }, { key: 'quarter', label: 'Quarter', get: (r) => quarterOf(r.date), time: true },
  { key: 'month', label: 'Month', get: (r) => monthOf(r.date), time: true },
]
const METRICS = [
  { key: 'sales', label: 'Revenue', format: money }, { key: 'profit', label: 'Profit', format: money },
  { key: 'quantity', label: 'Units sold', format: num }, { key: 'discount', label: 'Discount', format: (v) => pct(v), agg: 'avg' },
]

export default function Sales({ data }) {
  const [f, setF] = useState({ year: 'All', region: 'All', category: 'All', segment: 'All' })
  const [pick, setPick] = useState(null) // Aditya: filter set by clicking a bar, slice or point in a chart
  const [range, setRange] = useState({}) // Aditya: date range filter ({ from, to }); year-over-year ignores it, like the year filter
  const all = data.sales
  const bounds = useMemo(() => { const d = all.map((r) => r.date).filter(Boolean).sort(); return [d[0]?.slice(0, 10), d[d.length - 1]?.slice(0, 10)] }, [all])
  const keep = (r, skipYear) => (skipYear || ((f.year === 'All' || year(r) === f.year) && inRange(r.date, range))) && (f.region === 'All' || r.region === f.region)
    && (f.category === 'All' || r.category === f.category) && (f.segment === 'All' || r.segment === f.segment) && (!pick || pick.match(r))
  const rows = useMemo(() => all.filter((r) => keep(r)), [all, f, pick, range]) // eslint-disable-line react-hooks/exhaustive-deps

  const k = useMemo(() => {
    const total = sum(rows, 'sales')
    const profit = sum(rows, 'profit')
    const orders = distinct(rows, 'orderId')
    // Year-over-year: the selected (or latest) year against the one before, with the other filters applied.
    const others = all.filter((r) => keep(r, true))
    const ys = uniq(others, year)
    const latest = f.year === 'All' ? ys[ys.length - 1] : f.year
    const prev = String(Number(latest) - 1)
    const yr = (y) => others.filter((r) => year(r) === y)
    const s1 = sum(yr(latest), 'sales'), s0 = sum(yr(prev), 'sales')
    const p1 = sum(yr(latest), 'profit'), p0 = sum(yr(prev), 'profit') // Aditya: profit year over year (only meaningful against a positive base)
    return {
      total, profit, orders, margin: total ? profit / total : 0, aov: orders ? total / orders : 0, customers: distinct(rows, 'customerId'),
      yoy: s0 ? s1 / s0 - 1 : null, profitYoy: p0 > 0 ? p1 / p0 - 1 : null, latest, prev,
      quarters: aggregate(rows, { groupBy: (r) => quarterOf(r.date), metric: 'sales', sort: 'name' }),
      byCat: aggregate(rows, { groupBy: 'category', metric: 'sales' }).map((d) => ({ name: d.name, value: sum(rows.filter((r) => r.category === d.name), 'profit') / d.value })).sort((a, b) => b.value - a.value),
      byRegion: aggregate(rows, { groupBy: 'region', metric: 'sales' }),
    }
  }, [rows, all, f.year, pick, range]) // eslint-disable-line react-hooks/exhaustive-deps

  const src = data.sources.sales
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Sales performance</h1>
          <p>{src.name} · {num(rows.length)} order lines {src.kind !== 'real' && <span className="badge">{src.kind === 'imported' ? 'Your data' : 'Sample data'}</span>}</p>
        </div>
        <div className="filters">
          <Filter label="Year" value={f.year} all="All years" options={uniq(all, year)} onChange={(year) => setF({ ...f, year })} />
          <Filter label="Region" value={f.region} all="All regions" options={uniq(all, (r) => r.region)} onChange={(region) => setF({ ...f, region })} />
          <Filter label="Category" value={f.category} all="All categories" options={uniq(all, (r) => r.category)} onChange={(category) => setF({ ...f, category })} />
          <Filter label="Segment" value={f.segment} all="All segments" options={uniq(all, (r) => r.segment)} onChange={(segment) => setF({ ...f, segment })} />
          <DateRange value={range} onChange={setRange} min={bounds[0]} max={bounds[1]} />
        </div>
      </div>

      <Insights items={salesInsights(k)} />
      {/* Aditya: Bento adds drag/resize/hide layout editing and saved views for this tab */}
      <Bento tab="sales" datasets={['sales']} pick={pick} onClearPick={() => setPick(null)} pickRows={rows}>
        <Tile key="total-revenue" title="Total revenue" tone="hero" className="c2 r2" rows={k.quarters.map((d) => ({ Quarter: d.name, Revenue: +d.value.toFixed(2) }))}>
          <Rings />
          <div className="huge"><CountUp value={k.total} format={money} /></div>
          {k.yoy != null && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 15 }}>
              {/* Aditya: green badge when revenue grew year over year, red when it fell; the words say what changed */}
              <span className={`delta ${k.yoy >= 0 ? 'up' : 'down'}`} style={{ fontSize: 15 }}>{k.yoy >= 0 ? '▲' : '▼'} {pct(Math.abs(k.yoy))} {k.yoy >= 0 ? 'more' : 'less'} revenue</span>
              <span style={{ opacity: 0.85 }}>in {k.latest} vs {k.prev}</span>
            </div>
          )}
          {/* Aditya: the trend chart fills the card's spare height instead of leaving a gap above the stat boxes */}
          <FillChart type="area" data={k.quarters} colors={['#ffffff']} format={money} labels={false} grid={false} />
          <div className="stat-boxes" style={{ marginTop: 18 }}>
            <div><small>Orders</small><b><CountUp value={k.orders} format={num} /></b></div>
            <div><small>Avg order</small><b>{money(k.aov)}</b></div>
            <div><small>Customers</small><b><CountUp value={k.customers} format={num} /></b></div>
          </div>
        </Tile>

        <Tile key="profit" title="Profit" tone="warm" rows={k.byCat.map((d) => ({ Category: d.name, Margin: +d.value.toFixed(4) }))}>
          <div className="big"><CountUp value={k.profit} format={money} /></div>
          {/* Aditya: green "Profit" or red "Loss" badge, plus how profit moved against the year before */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', margin: '6px 0' }}>
            <span className={`delta ${k.profit >= 0 ? 'up' : 'down'}`}>{k.profit >= 0 ? '▲ Profit' : '▼ Loss'}</span>
            {k.profitYoy != null && <span className={`delta ${k.profitYoy >= 0 ? 'up' : 'down'}`}>{k.profitYoy >= 0 ? '▲' : '▼'} {pct(Math.abs(k.profitYoy))} {k.profitYoy >= 0 ? 'more' : 'less'} profit vs {k.prev}</span>}
          </div>
          <div className="sub">{pct(k.margin)} margin · by category below</div>
          <BarList items={k.byCat} color="var(--wmb)" format={(v) => pct(v)} />
        </Tile>

        <Tile key="revenue-by-region" title="Revenue by region" tone="cool" rows={k.byRegion.map((d) => ({ Region: d.name, Revenue: +d.value.toFixed(2) }))}>
          <div className="big">{k.byRegion[0]?.name ?? '–'}</div>
          <div className="sub">leads with {money(k.byRegion[0]?.value ?? 0)}</div>
          <BarList items={k.byRegion} color="var(--clb)" format={money} />
        </Tile>

        <ChartTile key="sales-segment" id="sales-segment" title="Customer segment" sub="Share of revenue" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'pie', groupBy: 'segment', metric: 'sales' }} height={170} />
        <ChartTile key="sales-ship" id="sales-ship" title="Ship mode" sub="Revenue by delivery speed" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'hbar', groupBy: 'shipMode', metric: 'sales', palette: 'plum' }} height={170} />
        <ChartTile key="sales-subcat" id="sales-subcat" title="Top sub-categories" sub="Revenue, top 6" tone="dark" className="c2" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'bar', groupBy: 'subCategory', metric: 'sales', topN: 6, palette: 'plum' }} height={250} />
        <ChartTile key="sales-states" id="sales-states" title="Top states" sub="Revenue, top 5" className="c2" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'hbar', groupBy: 'state', metric: 'sales', topN: 5, palette: 'plum' }} height={250} />
      </Bento>
    </>
  )
}
