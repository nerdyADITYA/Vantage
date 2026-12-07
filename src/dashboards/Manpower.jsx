// Added for Aditya: Manpower dashboard (IBM HR data) in the Plum Bento layout.
import { useMemo, useState } from 'react'
import { aggregate, sum } from '../lib/aggregate.js'
import { dec, money, num, pct } from '../lib/format.js'
import { CountUp } from '../lib/motion.jsx'
import Tile, { BarList, Insights } from '../components/Tile.jsx'
import { manpowerInsights } from '../lib/insights.js'
import Bento from '../components/Layout.jsx'
import ChartTile from '../components/Chart.jsx'
import Filter, { uniq } from '../components/Filters.jsx'
import { Rings } from '../components/Icons.jsx'

const SAT = ['Low', 'Medium', 'High', 'Very high']
const AGES = ['18–24', '25–34', '35–44', '45–54', '55+']
const ageBand = (r) => (r.age == null ? null : r.age < 25 ? AGES[0] : r.age < 35 ? AGES[1] : r.age < 45 ? AGES[2] : r.age < 55 ? AGES[3] : AGES[4])
const DIMS = [
  { key: 'department', label: 'Department' }, { key: 'jobRole', label: 'Job role' }, { key: 'gender', label: 'Gender' },
  { key: 'ageBand', label: 'Age band', get: ageBand, order: AGES },
  { key: 'satisfaction', label: 'Job satisfaction', get: (r) => SAT[r.jobSatisfaction - 1], order: SAT },
  { key: 'overTime', label: 'Overtime', get: (r) => (r.overTime == null ? null : r.overTime ? 'Overtime' : 'No overtime') },
]
const METRICS = [
  { key: 'headcount', label: 'Headcount', get: () => 1, agg: 'sum', format: num },
  { key: 'attrition', label: 'Attrition rate', agg: 'rate', format: (v) => pct(v) },
  { key: 'monthlyIncome', label: 'Monthly income', agg: 'avg', format: money },
  { key: 'yearsAtCompany', label: 'Tenure (years)', agg: 'avg', format: (v) => dec(v) },
  { key: 'age', label: 'Age', agg: 'avg', format: (v) => dec(v) },
]
const rate = (rows) => (rows.length ? rows.filter((r) => r.attrition).length / rows.length : 0)
const avg = (rows, k) => (rows.length ? sum(rows, k) / rows.length : 0)

export default function Manpower({ data }) {
  const [f, setF] = useState({ department: 'All', jobRole: 'All', gender: 'All' })
  const [pick, setPick] = useState(null) // Aditya: filter set by clicking a bar, slice or point in a chart
  const all = data.employees
  const rows = useMemo(() => all.filter((r) => Object.entries(f).every(([k, v]) => v === 'All' || r[k] === v) && (!pick || pick.match(r))), [all, f, pick])

  const k = useMemo(() => {
    const ot = rows.filter((r) => r.overTime)
    const genders = aggregate(rows, { groupBy: 'gender', metric: null, agg: 'count' })
    return {
      depts: aggregate(rows, { groupBy: 'department', metric: null, agg: 'count' }),
      attr: rate(rows),
      attrByDept: aggregate(rows, { groupBy: 'department', metric: 'attrition', agg: 'rate' }),
      otShare: rows.length ? ot.length / rows.length : 0,
      otAttr: [{ name: 'With overtime', value: rate(ot) }, { name: 'Without overtime', value: rate(rows.filter((r) => !r.overTime)) }],
      genders,
    }
  }, [rows])

  const total = rows.length
  // Gender pictogram: 10 figures, each one ≈ 10% of headcount.
  const figures = k.genders.flatMap((g, gi) => Array(Math.round((g.value / (total || 1)) * 10)).fill(gi)).slice(0, 10)
  const src = data.sources.employees
  const set = (key) => (v) => setF({ ...f, [key]: v })

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Manpower</h1>
          <p>{src.name} · {num(total)} employees {src.kind !== 'real' && <span className="badge">{src.kind === 'imported' ? 'Your data' : 'Sample data'}</span>}</p>
        </div>
        <div className="filters">
          <Filter label="Department" value={f.department} all="All departments" options={uniq(all, (r) => r.department)} onChange={set('department')} />
          <Filter label="Job role" value={f.jobRole} all="All roles" options={uniq(all, (r) => r.jobRole)} onChange={set('jobRole')} />
          <Filter label="Gender" value={f.gender} all="All genders" options={uniq(all, (r) => r.gender)} onChange={set('gender')} />
        </div>
      </div>

      <Insights items={manpowerInsights({ ...k, companyAttr: rows.length < all.length ? rate(all) : null })} />
      {/* Aditya: Bento adds drag/resize/hide layout editing and saved views for this tab */}
      <Bento tab="manpower" datasets={['employees']} pick={pick} onClearPick={() => setPick(null)} pickRows={rows}>
        {/* Aditya: one row tall (was r2) so the hero no longer stretches into empty space */}
        <Tile key="headcount" title="Headcount" tone="hero" className="c2" rows={k.depts.map((d) => ({ Department: d.name, Employees: d.value }))}>
          <Rings />
          <div className="huge"><CountUp value={total} format={num} /></div>
          <div style={{ fontSize: 15, opacity: 0.85 }}>employees across {k.depts.length} department{k.depts.length === 1 ? '' : 's'}</div>
          <div style={{ display: 'flex', height: 14, borderRadius: 99, overflow: 'hidden', gap: 2, margin: '22px 0 10px' }} role="img" aria-label="Headcount by department">
            {k.depts.map((d, i) => <i key={d.name} style={{ flex: d.value, background: `rgba(255,255,255,${0.9 - i * 0.28})` }} />)}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 14 }}>
            {k.depts.map((d, i) => <span key={d.name}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, marginRight: 6, background: `rgba(255,255,255,${0.9 - i * 0.28})` }} />{d.name} <b>{pct(d.value / (total || 1), 0)}</b></span>)}
          </div>
          <div className="stat-boxes" style={{ marginTop: 'auto' }}>
            <div><small>Avg tenure</small><b>{dec(avg(rows, 'yearsAtCompany'))} yrs</b></div>
            <div><small>Avg income</small><b>{money(avg(rows, 'monthlyIncome'))}/mo</b></div>
            <div><small>Avg age</small><b>{dec(avg(rows, 'age'))}</b></div>
          </div>
        </Tile>

        <Tile key="attrition" title="Attrition" tone="warm" rows={k.attrByDept.map((d) => ({ Department: d.name, 'Attrition rate': +d.value.toFixed(4) }))}>
          <div className="big"><CountUp value={k.attr * 100} format={(v) => `${v.toFixed(1)}%`} /></div>
          {/* Aditya: the HR data is one snapshot (no earlier period), so a filtered view is compared with the whole company */}
          <div className="sub">{num(rows.filter((r) => r.attrition).length)} people left{rows.length < all.length && ` · company-wide ${pct(rate(all))}`} · by department</div>
          <BarList items={k.attrByDept} color="var(--wmb)" format={(v) => pct(v)} />
        </Tile>

        <Tile key="overtime" title="Overtime" tone="cool" rows={k.otAttr.map((d) => ({ Group: d.name, 'Attrition rate': +d.value.toFixed(4) }))}>
          <div className="big">{pct(k.otShare, 0)}</div>
          <div className="sub">work overtime · attrition rate below</div>
          <BarList items={k.otAttr} color="var(--clb)" format={(v) => pct(v)} />
        </Tile>

        <Tile key="gender-mix" title="Gender mix" sub="Each figure ≈ 10% of headcount" rows={k.genders.map((g) => ({ Gender: g.name, Employees: g.value }))}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, margin: '16px 0 12px' }} role="img" aria-label={k.genders.map((g) => `${g.name} ${pct(g.value / (total || 1), 0)}`).join(', ')}>
            {figures.map((gi, i) => (
              <svg key={i} viewBox="0 0 24 40" height="40" fill={gi === 0 ? 'var(--clb)' : 'var(--wmb)'} aria-hidden="true"><circle cx="12" cy="7" r="6" /><path d="M3 40V22a9 9 0 0 1 18 0v18z" /></svg>
            ))}
          </div>
          <div className="legend">
            {k.genders.map((g, gi) => <span key={g.name}><i style={{ background: gi === 0 ? 'var(--clb)' : 'var(--wmb)' }} />{g.name}<b>{pct(g.value / (total || 1), 0)}</b></span>)}
          </div>
        </Tile>

        <ChartTile key="mp-satisfaction" id="mp-satisfaction" title="Job satisfaction" sub="Employees per score" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'bar', groupBy: 'satisfaction', metric: 'headcount', palette: 'plum' }} height={180} />
        <ChartTile key="mp-roles" id="mp-roles" title="Job roles" sub="Headcount by role" className="c2" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'hbar', groupBy: 'jobRole', metric: 'headcount', palette: 'plum' }} height={250} />
        {/* Aditya: full width fills the gap left by the one-row hero */}
        <ChartTile key="mp-age" id="mp-age" title="Age distribution" sub="Employees per age band" tone="dark" className="full" rows={rows} dims={DIMS} metrics={METRICS} onPick={setPick} defaults={{ type: 'bar', groupBy: 'ageBand', metric: 'headcount', palette: 'plum' }} height={250} />
      </Bento>
    </>
  )
}
