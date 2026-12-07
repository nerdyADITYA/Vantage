// Added for Aditya: Attendance dashboard — daily log (synthetic) plus UCI absence records — in the Plum Bento layout.
import { useMemo, useState } from 'react'
import { aggregate, inRange, monthOf, sum } from '../lib/aggregate.js'
import { dec, num, pct } from '../lib/format.js'
import { CountUp } from '../lib/motion.jsx'
import Tile, { BarList, Insights } from '../components/Tile.jsx'
import { attendanceInsights } from '../lib/insights.js'
import Bento from '../components/Layout.jsx'
import ChartTile, { ChartView } from '../components/Chart.jsx'
import Filter, { DateRange, uniq } from '../components/Filters.jsx'
import { Rings } from '../components/Icons.jsx'
import { PALETTES, useTheme } from '../store.jsx'

const BINS = ['7:00', '7:30', '8:00', '8:30', '9:00', '9:30', '10:00']
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const ABS_DIMS = [
  { key: 'reason', label: 'Reason' }, { key: 'weekday', label: 'Weekday', order: WEEK },
  { key: 'season', label: 'Season' }, { key: 'month', label: 'Month', get: (r) => MONTHS[r.month - 1], order: MONTHS },
]
const ABS_METRICS = [
  { key: 'records', label: 'Absences', get: () => 1, agg: 'sum', format: num },
  { key: 'hours', label: 'Hours lost', format: (v) => `${num(v)} h` },
]
const staff = (r) => r.onTime + r.late + r.leave + r.absent
const present = (rows) => { const t = sum(rows, staff); return t ? sum(rows, (r) => r.onTime + r.late) / t : 0 }
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric' })

export default function Attendance({ data }) {
  const all = data.attendance
  const months = uniq(all, (r) => monthOf(r.date))
  const [f, setF] = useState({ month: months[months.length - 1] ?? 'All', department: 'All' })
  const theme = useTheme()
  const [pick, setPick] = useState(null) // Aditya: filter set by clicking a bar, slice or point in a chart
  const [range, setRange] = useState({}) // Aditya: date range filter, applied together with the month filter
  const days = useMemo(() => uniq(all, (r) => r.date), [all])
  const absences = useMemo(() => (pick ? data.absences.filter(pick.match) : data.absences), [data.absences, pick])
  const inDept = useMemo(() => all.filter((r) => f.department === 'All' || r.department === f.department), [all, f.department])
  const rows = useMemo(() => inDept.filter((r) => (f.month === 'All' || monthOf(r.date) === f.month) && inRange(r.date, range)), [inDept, f.month, range])

  const k = useMemo(() => {
    const days = uniq(rows, (r) => r.date)
    const today = rows.filter((r) => r.date === days[days.length - 1])
    const total = sum(today, staff)
    const daily = days.map((d) => { const dr = rows.filter((r) => r.date === d); return { name: d.slice(5), date: d, value: present(dr) } })
    const checkIn = BINS.map((b, i) => ({ name: b, value: sum(rows, (r) => r.checkIn?.[i] ?? 0) }))
    return {
      day: days[days.length - 1], today, total,
      status: [['On time', 'onTime'], ['Late', 'late'], ['On leave', 'leave'], ['Absent', 'absent']].map(([name, key]) => ({ name, value: sum(today, key) })),
      rate: present(rows), daily,
      hours: rows.length ? sum(rows, 'hours') / rows.length : 0,
      leave: sum(rows, 'leave'), late: sum(rows, 'late'),
      lateShare: sum(rows, staff) ? sum(rows, 'late') / sum(rows, staff) : 0,
      checkIn: checkIn.slice(3), hasCheckIn: checkIn.some((c) => c.value > 0),
      onTimeByDept: aggregate(rows, { groupBy: 'department', metric: 'onTime' }).map((d) => ({ name: d.name, value: d.value / (sum(rows.filter((r) => r.department === d.name), staff) || 1) })).sort((a, b) => b.value - a.value),
    }
  }, [rows])

  // Aditya: change against the previous month (only when one month is selected and the data has the month before).
  const trend = useMemo(() => {
    const i = months.indexOf(f.month)
    if (i < 1) return null
    const prev = inDept.filter((r) => monthOf(r.date) === months[i - 1])
    const pStaff = sum(prev, staff)
    return { label: new Date(`${months[i - 1]}-01T00:00:00`).toLocaleString('en-IN', { month: 'short' }), rate: k.rate - present(prev), late: k.lateShare - (pStaff ? sum(prev, 'late') / pStaff : 0) }
  }, [months, f.month, inDept, k.rate, k.lateShare])
  // Aditya: most common absence reason, for the written takeaways
  const topReason = useMemo(() => { const r = aggregate(absences, { groupBy: 'reason', metric: null, agg: 'count' })[0]; return r && { name: r.name, share: r.value / absences.length } }, [absences])
  const pts = (d) => (Math.abs(d) < 0.0005 ? `no change vs ${trend.label}` : `${d > 0 ? '▲' : '▼'} ${Math.abs(d * 100).toFixed(1)} pts vs ${trend.label}`)

  // Calendar heatmap: one cell per working day, darker = higher presence.
  const cal = useMemo(() => {
    const vals = k.daily.map((d) => d.value)
    const lo = Math.min(...vals), hi = Math.max(...vals)
    return k.daily.map((d) => ({ ...d, wd: (new Date(`${d.date}T00:00:00`).getDay() + 6) % 7, t: hi > lo ? (d.value - lo) / (hi - lo) : 1 }))
  }, [k.daily])
  const firstCol = cal[0]?.wd ?? 0
  const lineColor = PALETTES.plum[theme][0]
  const src = data.sources.attendance

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Attendance</h1>
          <p>{src.name} · {range.from || range.to ? `${range.from ?? days[0]} to ${range.to ?? days[days.length - 1]}` /* Aditya: show the date range when one is set */ : f.month === 'All' ? 'all months' : monthName(f.month)} {src.kind !== 'real' && <span className="badge">{src.kind === 'imported' ? 'Your data' : 'Sample data'}</span>}</p>
        </div>
        <div className="filters">
          <Filter label="Month" value={f.month} all="All months" options={months.map((m) => [m, monthName(m)])} onChange={(month) => setF({ ...f, month })} />
          <Filter label="Department" value={f.department} all="All departments" options={uniq(all, (r) => r.department)} onChange={(department) => setF({ ...f, department })} />
          {/* Aditya: a date range spans months, so picking one switches the month filter to All months */}
          <DateRange value={range} onChange={(r) => { setRange(r); if (r.from || r.to) setF({ ...f, month: 'All' }) }} min={days[0]} max={days[days.length - 1]} />
        </div>
      </div>

      <Insights items={rows.length ? attendanceInsights({ ...k, trend, topReason }) : []} />
      {/* Aditya: Bento adds drag/resize/hide layout editing and saved views for this tab */}
      <Bento tab="attendance" datasets={['attendance', 'absences']} pick={pick} onClearPick={() => setPick(null)} pickRows={absences}>
        {/* Aditya: one row tall (was r2) so the hero no longer stretches into empty space */}
        <Tile key="present" title={`Present on ${k.day ?? '–'}`} tone="hero" className="c2" rows={k.status.map((s) => ({ Status: s.name, People: s.value }))}>
          <Rings />
          <div className="huge"><CountUp value={k.total ? (k.status[0].value + k.status[1].value) / k.total * 100 : 0} format={(v) => `${v.toFixed(1)}%`} /></div>
          <div style={{ fontSize: 15, opacity: 0.85 }}>{num(k.status[0].value + k.status[1].value)} of {num(k.total)} people at work on the last day shown</div>
          <div style={{ display: 'flex', height: 14, borderRadius: 99, overflow: 'hidden', gap: 2, margin: '22px 0 10px' }} role="img" aria-label="Status split">
            {k.status.map((s, i) => <i key={s.name} style={{ flex: s.value, background: `rgba(255,255,255,${0.92 - i * 0.22})` }} />)}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 14 }}>
            {k.status.map((s, i) => <span key={s.name}><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, marginRight: 6, background: `rgba(255,255,255,${0.92 - i * 0.22})` }} />{s.name} <b>{num(s.value)}</b></span>)}
          </div>
          <div className="stat-boxes" style={{ marginTop: 'auto' }}>
            <div><small>Period rate</small><b>{pct(k.rate)}</b>{trend && <small className="trend">{pts(trend.rate)}</small>}</div>
            <div><small>Avg hours</small><b>{dec(k.hours)} h</b></div>
            <div><small>Leave days</small><b><CountUp value={k.leave} format={num} /></b></div>
          </div>
        </Tile>

        <Tile key="late-arrivals" title="Late arrivals" tone="warm" rows={k.checkIn.map((c) => ({ 'Check-in': c.name, People: c.value }))}>
          <div className="big"><CountUp value={k.late} format={num} /></div>
          <div className="sub">{pct(k.lateShare)} of staff-days{trend && ` (${pts(trend.late)})`} · {k.hasCheckIn ? 'check-ins from 8:30' : 'no check-in times in this data'}</div>
          {k.hasCheckIn && <BarList items={k.checkIn} color="var(--wmb)" format={num} />}
        </Tile>

        <Tile key="on-time-by-department" title="On time by department" tone="cool" rows={k.onTimeByDept.map((d) => ({ Department: d.name, 'On-time rate': +d.value.toFixed(4) }))}>
          <div className="big">{k.onTimeByDept[0]?.name ?? '–'}</div>
          <div className="sub">most punctual at {pct(k.onTimeByDept[0]?.value ?? 0)}</div>
          <BarList items={k.onTimeByDept} color="var(--clb)" format={(v) => pct(v)} />
        </Tile>

        <ChartTile key="att-reasons" id="att-reasons" title="Absence reasons" sub="UCI records, top 4" rows={absences} dims={ABS_DIMS} metrics={ABS_METRICS} onPick={setPick} defaults={{ type: 'pie', groupBy: 'reason', metric: 'records', topN: 4 }} height={160} />
        <ChartTile key="att-weekday" id="att-weekday" title="Absences by weekday" sub="UCI records" rows={absences} dims={ABS_DIMS} metrics={ABS_METRICS} onPick={setPick} defaults={{ type: 'bar', groupBy: 'weekday', metric: 'records', palette: 'plum' }} height={180} />

        <Tile key="presence-calendar" title="Presence calendar" sub="Brighter = more people at work" tone="dark" className="c2" rows={k.daily.map((d) => ({ Date: d.date, 'Present rate': +d.value.toFixed(4) }))}>
          <div style={{ display: 'grid', gridTemplateRows: 'repeat(5, 1fr)', gridAutoFlow: 'column', gridAutoColumns: 'minmax(12px, 30px)', gap: 4, marginTop: 16 }} role="img" aria-label="Daily presence heatmap">
            {Array.from({ length: firstCol }, (_, i) => <span key={`pad${i}`} />)}
            {cal.map((d) => <span key={d.date} title={`${d.date}: ${pct(d.value)}`} style={{ aspectRatio: '1', borderRadius: 4, background: `color-mix(in srgb, #a78bfa ${20 + d.t * 80}%, transparent)` }} />)}
          </div>
          <div className="legend" style={{ marginTop: 12 }}><span>{pct(Math.min(...k.daily.map((d) => d.value), 1))}</span><span style={{ marginLeft: 'auto' }}>{pct(Math.max(...k.daily.map((d) => d.value), 0))}</span></div>
        </Tile>

        {/* Aditya: full width fills the gap left by the one-row hero */}
        <Tile key="daily-presence-rate" title="Daily presence rate" sub="Dashed line = 95% target" className="full" rows={k.daily.map((d) => ({ Date: d.date, 'Present rate': +d.value.toFixed(4) }))}>
          <div style={{ marginTop: 14 }}>
            <ChartView type="line" data={k.daily} colors={[lineColor]} format={(v) => pct(v)} labels={false} height={220} domain={['dataMin - 0.01', 1]} refY={0.95} />
          </div>
        </Tile>
      </Bento>
    </>
  )
}
