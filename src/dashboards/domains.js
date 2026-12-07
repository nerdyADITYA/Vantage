// Added for Aditya: the extra domain dashboards (finance, inventory, marketing, support, healthcare, education) as
// configuration. Domain.jsx draws any of them: filters, a hero tile with its trend, two summary tiles, customisable
// charts and written takeaways. Adding a domain means adding an entry here, its data generator and its import schema.
import { aggregate, distinct, monthOf, quarterOf, sum } from '../lib/aggregate.js'
import { dec, money, num, pct } from '../lib/format.js'

const count = { key: 'count', get: () => 1, agg: 'sum', format: (v) => num(v) }
const signed = (v) => `${v >= 0 ? '+' : '−'}${pct(Math.abs(v))}`
const times = (v) => `${v.toFixed(1)}×`
const months = (rows) => distinct(rows, (r) => monthOf(r.date)) || 1
const share = (part, whole) => (whole ? part / whole : 0)
/** Ratio of two sums per group, highest first: e.g. revenue ÷ spend per channel. */
export function ratioBy(rows, key, top, bottom) {
  const m = new Map()
  for (const r of rows) {
    const k = typeof key === 'function' ? key(r) : r[key]
    if (k == null) continue
    const g = m.get(k) ?? [0, 0]
    g[0] += Number(top(r)) || 0; g[1] += Number(bottom(r)) || 0
    m.set(k, g)
  }
  return [...m].map(([name, [a, b]]) => ({ name: String(name), value: b ? a / b : 0 })).sort((x, y) => y.value - x.value)
}
const BANDS = ['Under 60%', '60–75%', '75–90%', '90%+'] // attendance bands (education)
const TIME = [
  { key: 'month', label: 'Month', get: (r) => (r.date ? monthOf(r.date) : null), time: true },
  { key: 'quarter', label: 'Quarter', get: (r) => (r.date ? quarterOf(r.date) : null), time: true },
]

// Each domain: label (tab), title, dataset, noun (what one row is), date (column or null), filters [key, label, all],
// dims / metrics (ChartTile shape), hero { title, value, format, series, upIsGood (Aditya: null = neutral badge), words: [rise, fall] (Aditya: says what the badge's change means), stats }, tiles (two BarList tiles),
// charts (ChartTile props) and insights(rows) → sentences.
export const DOMAINS = {
  finance: {
    label: 'Finance', title: 'Expenses & budget', dataset: 'finance', noun: 'ledger lines', date: 'date',
    filters: [['department', 'Department', 'All departments'], ['category', 'Category', 'All categories'], ['type', 'Type', 'Opex & Capex']],
    dims: [{ key: 'department', label: 'Department' }, { key: 'category', label: 'Category' }, { key: 'type', label: 'Opex / Capex' }, ...TIME],
    metrics: [{ key: 'actual', label: 'Actual spend', format: money }, { key: 'budget', label: 'Budget', format: money },
      { key: 'variance', label: 'Over / under budget', get: (r) => r.actual - r.budget, format: money }],
    hero: {
      title: 'Total spend', value: (rows) => sum(rows, 'actual'), format: money, series: { metric: 'actual' }, upIsGood: false, words: ['more spend', 'less spend'],
      stats: (rows) => [['Budget', money(sum(rows, 'budget'))], ['Vs budget', signed(share(sum(rows, 'actual'), sum(rows, 'budget')) - 1)], ['Per month', money(sum(rows, 'actual') / months(rows))]],
    },
    tiles: [
      { key: 'variance', title: 'Budget variance', tone: 'warm', format: signed,
        big: (rows) => signed(share(sum(rows, 'actual'), sum(rows, 'budget')) - 1),
        sub: (rows) => { const d = sum(rows, 'actual') - sum(rows, 'budget'); return `${money(Math.abs(d))} ${d > 0 ? 'over' : 'under'} budget · by department` },
        bars: (rows) => ratioBy(rows, 'department', (r) => r.actual, (r) => r.budget).map((d) => ({ ...d, value: d.value - 1 })) },
      { key: 'biggest-cost', title: 'Biggest cost', tone: 'cool', format: money,
        big: (rows) => aggregate(rows, { groupBy: 'category', metric: 'actual' })[0]?.name ?? '–',
        sub: (rows) => { const top = aggregate(rows, { groupBy: 'category', metric: 'actual' })[0]; return top ? `${pct(share(top.value, sum(rows, 'actual')))} of spend · all categories below` : '' },
        bars: (rows) => aggregate(rows, { groupBy: 'category', metric: 'actual' }) },
    ],
    charts: [
      { id: 'fin-dept', title: 'Budget vs actual', sub: 'By department', className: 'c2', defaults: { type: 'bar', groupBy: 'department', metric: 'actual', metric2: 'budget', palette: 'plum' }, height: 250 },
      { id: 'fin-type', title: 'Opex and Capex', sub: 'Share of spend', defaults: { type: 'pie', groupBy: 'type', metric: 'actual' }, height: 170 },
      { id: 'fin-quarter', title: 'Spend by quarter', sub: 'Actual', defaults: { type: 'bar', groupBy: 'quarter', metric: 'actual', palette: 'plum' }, height: 170 },
      { id: 'fin-category', title: 'Over or under budget', sub: 'By category', tone: 'dark', className: 'c2', defaults: { type: 'hbar', groupBy: 'category', metric: 'variance', palette: 'plum' }, height: 250 },
    ],
    insights(rows) {
      const a = sum(rows, 'actual'), b = sum(rows, 'budget'), out = []
      if (b) out.push(`Spending is ${pct(Math.abs(a / b - 1))} ${a > b ? 'over' : 'under'} budget (${money(Math.abs(a - b))}).`)
      const worst = aggregate(rows, { groupBy: 'department', metric: (r) => r.actual - r.budget })[0]
      if (worst?.value > 0) out.push(`${worst.name} overspent the most: ${money(worst.value)} above its budget.`)
      const top = aggregate(rows, { groupBy: 'category', metric: 'actual' })[0]
      if (top && a) out.push(`${top.name} is the biggest cost, at ${pct(top.value / a, 0)} of all spending.`)
      return out
    },
  },

  inventory: {
    label: 'Inventory', title: 'Inventory & stock', dataset: 'inventory', noun: 'stock lines', date: null,
    filters: [['warehouse', 'Warehouse', 'All warehouses'], ['category', 'Category', 'All categories']],
    dims: [{ key: 'category', label: 'Category' }, { key: 'warehouse', label: 'Warehouse' }, { key: 'product', label: 'Product' }, { key: 'supplier', label: 'Supplier' },
      { key: 'status', label: 'Stock status', get: (r) => stockStatus(r), order: ['Out of stock', 'Below reorder level', 'Healthy', 'Overstocked'] }],
    metrics: [{ key: 'value', label: 'Stock value', get: (r) => r.stock * r.unitCost, format: money }, { ...count, label: 'Stock lines' },
      { key: 'stock', label: 'Units in stock', format: num }, { key: 'monthlyDemand', label: 'Monthly demand', format: num },
      { key: 'leadTimeDays', label: 'Lead time', agg: 'avg', format: (v) => `${dec(v)} days` }],
    hero: {
      title: 'Stock value', value: (rows) => sum(rows, (r) => r.stock * r.unitCost), format: money, series: { groupBy: 'category', metric: (r) => r.stock * r.unitCost, type: 'bar' },
      stats: (rows) => [['Units', num(sum(rows, 'stock'))], ['Products', num(distinct(rows, 'product'))], ['Warehouses', num(distinct(rows, 'warehouse'))]],
    },
    tiles: [
      { key: 'reorder', title: 'Reorder now', tone: 'warm', format: num,
        big: (rows) => num(rows.filter((r) => r.stock < r.reorderLevel).length),
        sub: (rows) => `${num(rows.filter((r) => !r.stock).length)} out of stock · lines to reorder by warehouse`,
        bars: (rows) => aggregate(rows.filter((r) => r.stock < r.reorderLevel), { groupBy: 'warehouse', metric: null, agg: 'count' }) },
      { key: 'cover', title: 'Days of cover', tone: 'cool', format: (v) => `${dec(v, 0)} days`,
        big: (rows) => `${dec(cover(rows), 0)} days`, sub: () => 'stock ÷ daily demand · by category',
        bars: (rows) => ratioBy(rows, 'category', (r) => r.stock, (r) => (r.monthlyDemand ?? 0) / 30) },
    ],
    charts: [
      { id: 'inv-status', title: 'Stock status', sub: 'Lines by health', defaults: { type: 'pie', groupBy: 'status', metric: 'count' }, height: 170 },
      { id: 'inv-warehouse', title: 'Value by warehouse', sub: 'Stock value', defaults: { type: 'bar', groupBy: 'warehouse', metric: 'value', palette: 'plum' }, height: 170 },
      { id: 'inv-products', title: 'Most valuable stock', sub: 'Top 8 products', tone: 'dark', className: 'c2', defaults: { type: 'hbar', groupBy: 'product', metric: 'value', topN: 8, palette: 'plum' }, height: 250 },
      { id: 'inv-supplier', title: 'Suppliers', sub: 'Stock value by supplier', className: 'c2', defaults: { type: 'hbar', groupBy: 'supplier', metric: 'value', palette: 'plum' }, height: 250 },
    ],
    insights(rows) {
      const out = [], low = rows.filter((r) => r.stock < r.reorderLevel), outOf = rows.filter((r) => !r.stock).length
      if (rows.length) out.push(`${num(low.length)} of ${num(rows.length)} stock lines are below their reorder level, and ${num(outOf)} are out of stock.`)
      const over = rows.filter((r) => stockStatus(r) === 'Overstocked')
      if (over.length) out.push(`${money(sum(over, (r) => r.stock * r.unitCost))} is tied up in overstocked lines (more than three months of demand).`)
      const wh = aggregate(rows, { groupBy: 'warehouse', metric: (r) => r.stock * r.unitCost })[0]
      if (wh) out.push(`${wh.name} holds the most stock by value (${money(wh.value)}).`)
      return out
    },
  },

  marketing: {
    label: 'Marketing', title: 'Marketing campaigns', dataset: 'marketing', noun: 'weekly results', date: 'date',
    filters: [['channel', 'Channel', 'All channels'], ['region', 'Region', 'All regions']],
    dims: [{ key: 'channel', label: 'Channel' }, { key: 'region', label: 'Region' }, { key: 'campaign', label: 'Campaign' }, ...TIME],
    metrics: [{ key: 'revenue', label: 'Revenue', format: money }, { key: 'spend', label: 'Spend', format: money }, { key: 'conversions', label: 'Conversions', format: num },
      { key: 'leads', label: 'Leads', format: num }, { key: 'clicks', label: 'Clicks', format: num }, { key: 'impressions', label: 'Impressions', format: num }],
    hero: {
      title: 'Campaign revenue', value: (rows) => sum(rows, 'revenue'), format: money, series: { metric: 'revenue' }, words: ['more revenue', 'less revenue'],
      stats: (rows) => [['Spend', money(sum(rows, 'spend'))], ['Return', times(share(sum(rows, 'revenue'), sum(rows, 'spend')))], ['Conversions', num(sum(rows, 'conversions'))]],
    },
    tiles: [
      { key: 'roas', title: 'Return on ad spend', tone: 'warm', format: times,
        big: (rows) => times(share(sum(rows, 'revenue'), sum(rows, 'spend'))), sub: () => 'revenue per ₹1 spent · by channel',
        bars: (rows) => ratioBy(rows, 'channel', (r) => r.revenue, (r) => r.spend) },
      { key: 'funnel', title: 'Conversion funnel', tone: 'cool', format: (v) => pct(v),
        big: (rows) => num(sum(rows, 'conversions')), sub: (rows) => `sales from ${num(sum(rows, 'clicks'))} clicks · step rates below`,
        bars: (rows) => [{ name: 'Impressions → clicks', value: share(sum(rows, 'clicks'), sum(rows, 'impressions')) },
          { name: 'Clicks → leads', value: share(sum(rows, 'leads'), sum(rows, 'clicks')) }, { name: 'Leads → sales', value: share(sum(rows, 'conversions'), sum(rows, 'leads')) }] },
    ],
    charts: [
      { id: 'mkt-spend', title: 'Where the budget goes', sub: 'Spend by channel', defaults: { type: 'pie', groupBy: 'channel', metric: 'spend' }, height: 170 },
      { id: 'mkt-region', title: 'Regions', sub: 'Revenue by region', defaults: { type: 'bar', groupBy: 'region', metric: 'revenue', palette: 'plum' }, height: 170 },
      { id: 'mkt-channel', title: 'Revenue vs spend', sub: 'By channel', className: 'c2', defaults: { type: 'bar', groupBy: 'channel', metric: 'revenue', metric2: 'spend', palette: 'plum' }, height: 250 },
      { id: 'mkt-campaign', title: 'Top campaigns', sub: 'Revenue, top 8', tone: 'dark', className: 'c2', defaults: { type: 'hbar', groupBy: 'campaign', metric: 'revenue', topN: 8, palette: 'plum' }, height: 250 },
    ],
    insights(rows) {
      const out = [], roas = ratioBy(rows, 'channel', (r) => r.revenue, (r) => r.spend)
      if (roas.length > 1) out.push(`${roas[0].name} returns ${times(roas[0].value)} its spend, the best of any channel; ${roas[roas.length - 1].name} returns ${times(roas[roas.length - 1].value)}.`)
      const conv = sum(rows, 'conversions')
      if (conv) out.push(`Each sale costs ${money(sum(rows, 'spend') / conv)} in ad spend on average.`)
      const peak = aggregate(rows, { groupBy: (r) => monthOf(r.date), metric: 'revenue' })[0]
      if (peak) out.push(`The best month was ${monthLabel(peak.name)}, with ${money(peak.value)} of revenue.`)
      return out
    },
  },

  support: {
    label: 'Support', title: 'Customer support', dataset: 'support', noun: 'tickets', date: 'date',
    filters: [['channel', 'Channel', 'All channels'], ['priority', 'Priority', 'All priorities'], ['category', 'Category', 'All categories']],
    dims: [{ key: 'category', label: 'Category' }, { key: 'channel', label: 'Channel' }, { key: 'priority', label: 'Priority', order: ['Low', 'Medium', 'High', 'Urgent'] },
      { key: 'team', label: 'Team' }, { key: 'state', label: 'State' }, { key: 'status', label: 'Status' }, ...TIME],
    metrics: [{ ...count, label: 'Tickets' }, { key: 'resolutionHours', label: 'Resolution time', agg: 'avg', format: (v) => `${dec(v)} h` },
      { key: 'firstResponseMins', label: 'First response', agg: 'avg', format: (v) => `${num(v)} min` },
      { key: 'slaBreached', label: 'SLA breach rate', agg: 'rate', format: (v) => pct(v) }, { key: 'csat', label: 'Satisfaction (1–5)', agg: 'avg', format: (v) => dec(v, 2) }],
    hero: {
      title: 'Tickets', value: (rows) => rows.length, format: num, series: { metric: null, agg: 'count' }, upIsGood: false, words: ['more tickets', 'fewer tickets'],
      stats: (rows) => [['Open', num(rows.filter((r) => r.status === 'Open').length)], ['Avg resolution', `${dec(avg(rows, 'resolutionHours'))} h`], ['Satisfaction', `${dec(avg(rows, 'csat'))} / 5`]],
    },
    tiles: [
      { key: 'sla', title: 'SLA breaches', tone: 'warm', format: (v) => pct(v),
        big: (rows) => pct(share(rows.filter((r) => r.slaBreached).length, rows.filter((r) => r.status !== 'Open').length)),
        sub: (rows) => `${num(rows.filter((r) => r.slaBreached).length)} tickets missed their target · by priority`,
        bars: (rows) => aggregate(rows.filter((r) => r.status !== 'Open'), { groupBy: 'priority', metric: 'slaBreached', agg: 'rate', order: ['Urgent', 'High', 'Medium', 'Low'] }) },
      { key: 'csat', title: 'Customer satisfaction', tone: 'cool', format: (v) => dec(v, 2),
        big: (rows) => `${dec(avg(rows, 'csat'))} / 5`, sub: (rows) => `from ${num(rows.filter((r) => r.csat != null).length)} surveys · by channel`,
        bars: (rows) => aggregate(rows, { groupBy: 'channel', metric: 'csat', agg: 'avg' }) },
    ],
    charts: [
      { id: 'sup-category', title: 'Why customers write', sub: 'Tickets by category', defaults: { type: 'pie', groupBy: 'category', metric: 'count' }, height: 170 },
      { id: 'sup-channel', title: 'First response', sub: 'Average minutes by channel', defaults: { type: 'bar', groupBy: 'channel', metric: 'firstResponseMins', palette: 'plum' }, height: 170 },
      { id: 'sup-resolution', title: 'Resolution time', sub: 'Average hours by category', tone: 'dark', className: 'c2', defaults: { type: 'hbar', groupBy: 'category', metric: 'resolutionHours', palette: 'plum' }, height: 250 },
      { id: 'sup-state', title: 'Where tickets come from', sub: 'Top 8 states', className: 'c2', defaults: { type: 'hbar', groupBy: 'state', metric: 'count', topN: 8, palette: 'plum' }, height: 250 },
    ],
    insights(rows) {
      const out = [], slow = aggregate(rows, { groupBy: 'category', metric: 'resolutionHours', agg: 'avg' })[0]
      if (slow) out.push(`${slow.name} tickets take the longest to resolve: ${dec(slow.value)} hours on average.`)
      const sla = aggregate(rows.filter((r) => r.status !== 'Open'), { groupBy: 'priority', metric: 'slaBreached', agg: 'rate' })[0]
      if (sla?.value > 0) out.push(`${sla.name} tickets miss their SLA most often (${pct(sla.value)}).`)
      const csat = aggregate(rows, { groupBy: 'channel', metric: 'csat', agg: 'avg' })
      if (csat.length > 1) out.push(`Customers are happiest on ${csat[0].name} (${dec(csat[0].value)} / 5) and least happy on ${csat[csat.length - 1].name} (${dec(csat[csat.length - 1].value)}).`)
      return out
    },
  },

  healthcare: {
    label: 'Healthcare', title: 'Hospital admissions', dataset: 'healthcare', noun: 'admissions', date: 'date',
    filters: [['department', 'Department', 'All departments'], ['admissionType', 'Admission type', 'All admissions'], ['payer', 'Payer', 'All payers']],
    dims: [{ key: 'department', label: 'Department' }, { key: 'admissionType', label: 'Admission type' }, { key: 'payer', label: 'Payer' }, { key: 'gender', label: 'Gender' },
      { key: 'ageBand', label: 'Age band', order: ['0–14', '15–29', '30–44', '45–59', '60+'] }, { key: 'outcome', label: 'Outcome' }, ...TIME],
    metrics: [{ ...count, label: 'Admissions' }, { key: 'bill', label: 'Billing', format: money }, { key: 'avgBill', label: 'Average bill', get: (r) => r.bill, agg: 'avg', format: money },
      { key: 'lengthOfStay', label: 'Length of stay', agg: 'avg', format: (v) => `${dec(v)} days` }, { key: 'readmitted', label: 'Readmission rate', agg: 'rate', format: (v) => pct(v) }],
    hero: {
      title: 'Admissions', value: (rows) => rows.length, format: num, series: { metric: null, agg: 'count' }, upIsGood: null, words: ['more admissions', 'fewer admissions'], // Aditya: neither good nor bad, so the badge is neutral
      stats: (rows) => [['Avg stay', `${dec(avg(rows, 'lengthOfStay'))} days`], ['Billing', money(sum(rows, 'bill'))], ['Readmitted', pct(share(rows.filter((r) => r.readmitted).length, rows.length))]],
    },
    tiles: [
      { key: 'readmissions', title: 'Readmissions', tone: 'warm', format: (v) => pct(v),
        big: (rows) => pct(share(rows.filter((r) => r.readmitted).length, rows.length)),
        sub: (rows) => `${num(rows.filter((r) => r.readmitted).length)} patients back within 30 days · by department`,
        bars: (rows) => aggregate(rows, { groupBy: 'department', metric: 'readmitted', agg: 'rate' }) },
      { key: 'payers', title: 'Who pays', tone: 'cool', format: money,
        big: (rows) => aggregate(rows, { groupBy: 'payer', metric: 'bill' })[0]?.name ?? '–',
        sub: (rows) => { const t = aggregate(rows, { groupBy: 'payer', metric: 'bill' })[0]; return t ? `${pct(share(t.value, sum(rows, 'bill')), 0)} of billing · all payers below` : '' },
        bars: (rows) => aggregate(rows, { groupBy: 'payer', metric: 'bill' }) },
    ],
    charts: [
      { id: 'hc-type', title: 'Admission type', sub: 'Share of admissions', defaults: { type: 'pie', groupBy: 'admissionType', metric: 'count' }, height: 170 },
      { id: 'hc-age', title: 'Patient age', sub: 'Admissions by age band', defaults: { type: 'bar', groupBy: 'ageBand', metric: 'count', palette: 'plum' }, height: 170 },
      { id: 'hc-dept', title: 'Departments', sub: 'Admissions by department', className: 'c2', defaults: { type: 'hbar', groupBy: 'department', metric: 'count', palette: 'plum' }, height: 250 },
      { id: 'hc-stay', title: 'Length of stay', sub: 'Average days by department', tone: 'dark', className: 'c2', defaults: { type: 'hbar', groupBy: 'department', metric: 'lengthOfStay', palette: 'plum' }, height: 250 },
    ],
    insights(rows) {
      const out = [], busy = aggregate(rows, { groupBy: (r) => monthOf(r.date), metric: null, agg: 'count' })[0]
      if (busy) out.push(`The busiest month was ${monthLabel(busy.name)} with ${num(busy.value)} admissions.`)
      const stay = aggregate(rows, { groupBy: 'department', metric: 'lengthOfStay', agg: 'avg' })[0]
      if (stay) out.push(`${stay.name} patients stay longest: ${dec(stay.value)} days on average.`)
      const re = aggregate(rows, { groupBy: 'department', metric: 'readmitted', agg: 'rate' })[0]
      if (re?.value > 0) out.push(`${re.name} has the highest 30-day readmission rate (${pct(re.value)}).`)
      return out
    },
  },

  education: {
    label: 'Education', title: 'Student results', dataset: 'education', noun: 'student-terms', date: 'date',
    filters: [['programme', 'Programme', 'All programmes'], ['campus', 'Campus', 'All campuses'], ['year', 'Year', 'All years']],
    dims: [{ key: 'programme', label: 'Programme' }, { key: 'campus', label: 'Campus' }, { key: 'year', label: 'Year of study' }, { key: 'gender', label: 'Gender' },
      { key: 'term', label: 'Term', get: (r) => r.term, order: ['Jan–Jun 2025', 'Jul–Dec 2025', 'Jan–Jun 2026', 'Jul–Dec 2026'] },
      { key: 'scholarship', label: 'Scholarship', get: (r) => (r.scholarship == null ? null : r.scholarship ? 'Scholarship' : 'No scholarship') },
      { key: 'attendanceBand', label: 'Attendance band', get: (r) => attendanceBand(r.attendance), order: BANDS }],
    metrics: [{ ...count, label: 'Students' }, { key: 'passed', label: 'Pass rate', agg: 'rate', format: (v) => pct(v) }, { key: 'score', label: 'Average score', agg: 'avg', format: (v) => dec(v) },
      { key: 'attendance', label: 'Attendance', agg: 'avg', format: (v) => pct(v) }, { key: 'feesPaid', label: 'Fees collected', format: money },
      { key: 'outstanding', label: 'Fees outstanding', get: (r) => (r.feesDue ?? 0) - (r.feesPaid ?? 0), format: money }],
    hero: {
      title: 'Pass rate', value: (rows) => share(rows.filter((r) => r.passed).length, rows.length), format: (v) => pct(v), series: { metric: 'passed', agg: 'rate' }, words: ['higher pass rate', 'lower pass rate'], points: true, // Aditya: a rate changes in percentage points
      stats: (rows) => [['Students', num(distinct(rows, 'studentId'))], ['Avg score', dec(avg(rows, 'score'))], ['Attendance', pct(avg(rows, 'attendance'))]],
    },
    tiles: [
      { key: 'fees', title: 'Fees outstanding', tone: 'warm', format: money,
        big: (rows) => money(sum(rows, (r) => r.feesDue - r.feesPaid)), sub: (rows) => `${pct(share(sum(rows, 'feesPaid'), sum(rows, 'feesDue')))} collected · by campus`,
        bars: (rows) => aggregate(rows, { groupBy: 'campus', metric: (r) => r.feesDue - r.feesPaid }) },
      { key: 'attendance-effect', title: 'Attendance and results', tone: 'cool', format: (v) => pct(v),
        big: (rows) => pct(aggregate(rows, { groupBy: (r) => attendanceBand(r.attendance), metric: 'passed', agg: 'rate' }).find((d) => d.name === BANDS[3])?.value ?? 0),
        sub: () => `pass rate at ${BANDS[3]} attendance · each band below`,
        bars: (rows) => aggregate(rows, { groupBy: (r) => attendanceBand(r.attendance), metric: 'passed', agg: 'rate', order: [...BANDS].reverse() }) },
    ],
    charts: [
      { id: 'edu-programme', title: 'Programmes', sub: 'Average score', className: 'c2', defaults: { type: 'hbar', groupBy: 'programme', metric: 'score', palette: 'plum' }, height: 250 },
      { id: 'edu-scholarship', title: 'Scholarships', sub: 'Students', defaults: { type: 'pie', groupBy: 'scholarship', metric: 'count' }, height: 170 },
      { id: 'edu-campus', title: 'Campuses', sub: 'Pass rate', defaults: { type: 'bar', groupBy: 'campus', metric: 'passed', palette: 'plum' }, height: 170 },
      { id: 'edu-year', title: 'Year of study', sub: 'Average score', tone: 'dark', className: 'c2', defaults: { type: 'bar', groupBy: 'year', metric: 'score', palette: 'plum' }, height: 220 },
    ],
    insights(rows) {
      const out = [], bands = aggregate(rows, { groupBy: (r) => attendanceBand(r.attendance), metric: 'passed', agg: 'rate' })
      const hi = bands.find((d) => d.name === BANDS[3]), lo = bands.find((d) => d.name === BANDS[0])
      // Aditya: one decimal, so 99.6% isn't rounded up to 100%
      if (hi && lo) out.push(`Students attending ${BANDS[3]} of classes pass ${pct(hi.value)} of the time, against ${pct(lo.value)} below 60%.`)
      const best = aggregate(rows, { groupBy: 'programme', metric: 'score', agg: 'avg' })
      if (best.length > 1) out.push(`${best[0].name} has the highest average score (${dec(best[0].value)}); ${best[best.length - 1].name} the lowest (${dec(best[best.length - 1].value)}).`)
      const owed = aggregate(rows, { groupBy: 'campus', metric: (r) => r.feesDue - r.feesPaid })[0]
      if (owed?.value > 0) out.push(`${owed.name} campus has the most fees outstanding (${money(owed.value)}).`)
      return out
    },
  },
}

// Aditya: small helpers the configs share
function avg(rows, k) { const v = rows.map((r) => r[k]).filter((x) => x != null && x !== ''); return v.length ? v.reduce((a, b) => a + Number(b), 0) / v.length : 0 }
function stockStatus(r) { return !r.stock ? 'Out of stock' : r.stock < r.reorderLevel ? 'Below reorder level' : r.monthlyDemand && r.stock > r.monthlyDemand * 3 ? 'Overstocked' : 'Healthy' }
function cover(rows) { const d = sum(rows, 'monthlyDemand') / 30; return d ? sum(rows, 'stock') / d : 0 }
function attendanceBand(a) { return a == null ? null : a < 0.6 ? BANDS[0] : a < 0.75 ? BANDS[1] : a < 0.9 ? BANDS[2] : BANDS[3] }
/** 'YYYY-MM' → 'Nov 2026' */
export const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleString('en-IN', { month: 'short', year: 'numeric' })
