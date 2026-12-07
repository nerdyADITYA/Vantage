// Added for Aditya: one-off build step that turns raw datasets in data-raw/ into compact JSON in public/data/.
// Real files are used when present; otherwise data is generated from a fixed seed with the same columns,
// so the app always has data and every run produces identical output.
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as XLSX from 'xlsx'
import { generateDomains } from './domains.mjs' // Aditya: extra domain dashboards (seeded sample data)

XLSX.set_fs(fs)
const RAW = 'data-raw'
const OUT = path.join('public', 'data')
fs.mkdirSync(OUT, { recursive: true })

// mulberry32: tiny seeded PRNG so generated data is reproducible.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = (r, items, weights) => {
  let x = r() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) if ((x -= weights[i]) < 0) return items[i]
  return items[items.length - 1]
}
const round2 = (n) => Math.round(n * 100) / 100
// Aditya: the app shows rupees, so dollar-sized source amounts are scaled to realistic Indian figures.
// Sales ×85 (≈ USD→INR, total revenue ≈ ₹21 Cr). Salaries ×12, not ×85, so pay lands at Indian levels (≈ ₹12K–₹2.4 L a month).
const SALES_TO_INR = 85
const SALARY_TO_INR = 12
const readSheet = (file, opts = {}) => {
  const wb = XLSX.readFile(file, opts)
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null })
}
const write = (name, data) => {
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(data))
  console.log(`  ${name}: ${Array.isArray(data) ? data.length + ' rows' : 'ok'}`)
}
const sources = {}

// ---------- Manpower: IBM HR Analytics Employee Attrition & Performance ----------
const hrFile = path.join(RAW, 'ibm-hr-attrition.csv')
if (!fs.existsSync(hrFile)) throw new Error(`Missing ${hrFile}. See README "Data" section.`)
const employees = readSheet(hrFile).map((r) => ({
  id: Number(r.EmployeeNumber),
  age: Number(r.Age),
  attrition: r.Attrition === 'Yes',
  department: r.Department === 'Research & Development' ? 'R&D' : r.Department === 'Human Resources' ? 'HR' : r.Department,
  jobRole: r.JobRole,
  gender: r.Gender,
  monthlyIncome: Number(r.MonthlyIncome) * SALARY_TO_INR, // Aditya: rupees a month (see SALARY_TO_INR)
  yearsAtCompany: Number(r.YearsAtCompany),
  overTime: r.OverTime === 'Yes',
  jobSatisfaction: Number(r.JobSatisfaction),
  performanceRating: Number(r.PerformanceRating),
}))
if (employees.length < 1000 || employees.some((e) => !e.department || Number.isNaN(e.age))) throw new Error('IBM HR file looks malformed')
write('employees.json', employees)
sources.employees = { name: 'IBM HR Analytics Employee Attrition & Performance', kind: 'real', note: 'Fictional employees created by IBM data scientists.' }

// ---------- Attendance (absence reasons): UCI Absenteeism at Work ----------
const REASONS = ['Not specified', 'Infectious disease', 'Neoplasms', 'Blood disease', 'Endocrine and metabolic', 'Mental and behavioural',
  'Nervous system', 'Eye', 'Ear', 'Circulatory system', 'Respiratory system', 'Digestive system', 'Skin', 'Musculoskeletal',
  'Genitourinary', 'Pregnancy', 'Perinatal', 'Congenital', 'Abnormal findings', 'Injury or poisoning', 'External causes',
  'Health factors', 'Medical follow-up', 'Medical consultation', 'Blood donation', 'Laboratory exam', 'Unjustified absence',
  'Physiotherapy', 'Dental consultation']
const WEEKDAYS = { 2: 'Mon', 3: 'Tue', 4: 'Wed', 5: 'Thu', 6: 'Fri' }
const SEASONS = { 1: 'Summer', 2: 'Autumn', 3: 'Winter', 4: 'Spring' }
const absFile = path.join(RAW, 'absenteeism', 'Absenteeism_at_work.csv')
if (!fs.existsSync(absFile)) throw new Error(`Missing ${absFile}. See README "Data" section.`)
const absences = readSheet(absFile, { FS: ';' }).map((r, i) => ({
  id: i + 1,
  employee: Number(r.ID),
  reason: REASONS[Number(r['Reason for absence'])] ?? 'Not specified',
  month: Number(r['Month of absence']) || null,
  weekday: WEEKDAYS[Number(r['Day of the week'])] ?? null,
  season: SEASONS[Number(r.Seasons)] ?? null,
  hours: Number(r['Absenteeism time in hours']),
  age: Number(r.Age),
}))
if (absences.length < 700) throw new Error('UCI absenteeism file looks malformed')
write('absences.json', absences)
sources.absences = { name: 'Absenteeism at Work (UCI Machine Learning Repository)', kind: 'real', note: 'CC BY 4.0. Courier company in Brazil, 2007–2010.' }

// ---------- Sales: Kaggle Sample Superstore if present, else generated in the same columns ----------
const superstore = ['superstore.csv', 'Sample - Superstore.csv'].map((f) => path.join(RAW, f)).find((f) => fs.existsSync(f))
let sales
if (superstore) {
  const toIso = (d) => { const [m, day, y] = String(d).split('/'); return `${y}-${m.padStart(2, '0')}-${day.padStart(2, '0')}` }
  sales = readSheet(superstore, { raw: false, codepage: 1252 }).map((r) => ({
    orderId: r['Order ID'], date: toIso(r['Order Date']), shipMode: r['Ship Mode'], customerId: r['Customer ID'],
    segment: r.Segment, state: r.State, region: r.Region, category: r.Category, subCategory: r['Sub-Category'],
    product: r['Product Name'], sales: round2(Number(r.Sales)), quantity: Number(r.Quantity), discount: Number(r.Discount), profit: round2(Number(r.Profit)),
  }))
  sources.sales = { name: 'Sample Superstore (Kaggle)', kind: 'real', note: 'Check the licence on the Kaggle page before publishing.' }
} else {
  sales = generateSales()
  sources.sales = { name: 'Generated in the Sample Superstore format', kind: 'synthetic', note: 'Seeded sample data; drop the Kaggle CSV into data-raw/superstore.csv and re-run npm run data to use the real file.' }
}
// Aditya: convert sales and profit to rupees after generating/reading, so the seeded random sequence is unchanged.
sales = sales.map((s) => ({ ...s, sales: round2(s.sales * SALES_TO_INR), profit: round2(s.profit * SALES_TO_INR) }))
write('sales.json', sales)

function generateSales() {
  const r = rng(2014)
  // [sub-category, category, typical unit price, margin before discount, popularity]
  const CATALOG = [
    ['Phones', 'Technology', 380, 0.22, 9], ['Machines', 'Technology', 900, 0.12, 2], ['Accessories', 'Technology', 210, 0.26, 7],
    ['Copiers', 'Technology', 2100, 0.36, 1], ['Chairs', 'Furniture', 520, 0.12, 6], ['Tables', 'Furniture', 640, 0.02, 3],
    ['Bookcases', 'Furniture', 500, 0.06, 2], ['Furnishings', 'Furniture', 95, 0.18, 9], ['Storage', 'Office Supplies', 260, 0.14, 8],
    ['Binders', 'Office Supplies', 120, 0.28, 14], ['Appliances', 'Office Supplies', 230, 0.22, 4], ['Paper', 'Office Supplies', 62, 0.43, 13],
    ['Supplies', 'Office Supplies', 115, 0.08, 2], ['Art', 'Office Supplies', 34, 0.25, 8], ['Envelopes', 'Office Supplies', 65, 0.42, 2],
    ['Labels', 'Office Supplies', 34, 0.44, 3], ['Fasteners', 'Office Supplies', 14, 0.31, 2],
  ]
  // [state, region, weight, typical discount] (discount-heavy states lose money, as in the original)
  // Aditya: Indian states and union territories in four zones, replacing the US list; weights and discounts keep the original's shape.
  const STATES = [
    ['Maharashtra', 'West', 20, 0.07], ['Karnataka', 'South', 11, 0.05], ['Uttar Pradesh', 'North', 10, 0.37], ['Tamil Nadu', 'South', 6, 0.33],
    ['Delhi', 'North', 5, 0.06], ['Gujarat', 'West', 5, 0.39], ['Telangana', 'South', 4.7, 0.33], ['West Bengal', 'East', 3.8, 0.3],
    ['Haryana', 'North', 2.5, 0.05], ['Rajasthan', 'North', 2.5, 0.28], ['Kerala', 'South', 2.2, 0.3], ['Madhya Pradesh', 'West', 2.2, 0],
    ['Andhra Pradesh', 'South', 1.8, 0], ['Punjab', 'North', 1.8, 0.29], ['Odisha', 'East', 1.8, 0.32], ['Bihar', 'East', 1.5, 0],
    ['Goa', 'West', 1.4, 0], ['Chandigarh', 'North', 1.4, 0], ['Assam', 'East', 1.3, 0], ['Jharkhand', 'East', 1.2, 0.29],
    ['Uttarakhand', 'North', 1.1, 0], ['Chhattisgarh', 'West', 1, 0], ['Himachal Pradesh', 'North', 1, 0], ['Jammu and Kashmir', 'North', 0.9, 0],
    ['Puducherry', 'South', 0.8, 0], ['Meghalaya', 'East', 0.7, 0], ['Tripura', 'East', 0.7, 0], ['Manipur', 'East', 0.6, 0],
    ['Nagaland', 'East', 0.6, 0], ['Sikkim', 'East', 0.5, 0], ['Arunachal Pradesh', 'East', 0.5, 0], ['Mizoram', 'East', 0.5, 0],
    ['Ladakh', 'North', 0.4, 0], ['Andaman and Nicobar Islands', 'South', 0.4, 0], ['Dadra and Nagar Haveli and Daman and Diu', 'West', 0.4, 0],
    ['Lakshadweep', 'South', 0.1, 0],
  ]
  const MONTH_WEIGHT = [0.5, 0.35, 0.8, 0.75, 0.8, 0.8, 0.78, 0.8, 1.5, 0.95, 1.55, 1.6]
  const YEARS = { 2014: 969, 2015: 1038, 2016: 1315, 2017: 1687 }
  const SEGMENTS = ['Consumer', 'Corporate', 'Home Office']
  const SHIP = ['Standard Class', 'Second Class', 'First Class', 'Same Day']
  const customers = Array.from({ length: 793 }, (_, i) => ({
    id: `CU-${String(10000 + i * 7).slice(1)}`, segment: pick(r, SEGMENTS, [52, 30, 18]),
  }))
  const rows = []
  let orderNo = 100000
  for (const [year, orders] of Object.entries(YEARS)) {
    for (let o = 0; o < orders; o++) {
      const month = pick(r, [...Array(12).keys()], MONTH_WEIGHT)
      const day = 1 + Math.floor(r() * 28)
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const cust = customers[Math.floor(r() * customers.length)]
      const [state, region, , stateDiscount] = pick(r, STATES, STATES.map((s) => s[2]))
      const shipMode = pick(r, SHIP, [59.7, 19.5, 15.4, 5.4])
      const orderId = `IN-${year}-${orderNo++}` // Aditya: Indian order prefix to match the Indian states
      const lines = pick(r, [1, 2, 3, 4, 5], [50, 22, 14, 9, 5])
      for (let l = 0; l < lines; l++) {
        const [subCategory, category, price, margin] = pick(r, CATALOG, CATALOG.map((c) => c[4]))
        const quantity = pick(r, [1, 2, 3, 4, 5, 6, 7], [9, 24, 24, 12, 12, 8, 6])
        const unit = price * Math.exp((r() - 0.5) * 1.6) / 3
        const discount = stateDiscount && r() < 0.6 ? pick(r, [0.2, 0.3, 0.4, 0.5, 0.7, 0.8], [60, 10, 9, 5, 10, 6]) : r() < 0.15 ? 0.2 : 0
        const value = unit * quantity * (1 - discount)
        // small discounts trim margin; deep ones (≥ 0.4) turn the line into a loss, as in the original dataset
        const profit = value * (margin + 0.06 * (r() - 0.5) - discount * (discount >= 0.4 ? 1.6 : 0.45))
        rows.push({
          orderId, date, shipMode, customerId: cust.id, segment: cust.segment, state, region, category, subCategory,
          product: `${subCategory} item ${String(1 + Math.floor(r() * 60)).padStart(2, '0')}`,
          sales: round2(value), quantity, discount, profit: round2(profit),
        })
      }
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}

// ---------- Attendance (daily log): generated for the IBM employees, Jun–Nov 2026 ----------
{
  const r = rng(2026)
  const DEPT = { 'R&D': { late: 0.06, leave: 0.04 }, Sales: { late: 0.09, leave: 0.05 }, HR: { late: 0.05, leave: 0.06 } }
  // check-in buckets: 7:00, 7:30, 8:00, 8:30 (on time) then 9:00, 9:30, 10:00 (late)
  const ON_TIME_W = [95, 230, 420, 552]
  const LATE_W = [70, 20, 10]
  const rows = []
  for (let d = new Date(Date.UTC(2026, 5, 1)); d <= new Date(Date.UTC(2026, 10, 30)); d.setUTCDate(d.getUTCDate() + 1)) {
    const wd = d.getUTCDay()
    if (wd === 0 || wd === 6) continue
    const date = d.toISOString().slice(0, 10)
    const dayFactor = [0, 0.8, 0.9, 1, 1.15, 1.45][wd] * (date === '2026-11-27' ? 1.8 : 1) // Fridays and the day after Thanksgiving dip
    const byDept = {}
    for (const e of employees) {
      const p = DEPT[e.department]
      const t = (byDept[e.department] ??= { date, department: e.department, onTime: 0, late: 0, leave: 0, absent: 0, hours: 0, checkIn: [0, 0, 0, 0, 0, 0, 0] })
      const x = r()
      if (x < 0.015 * dayFactor) t.absent++
      else if (x < (0.015 + p.leave) * dayFactor) t.leave++
      else if (x < (0.015 + p.leave) * dayFactor + p.late * dayFactor) { t.late++; t.checkIn[4 + ['a', 'b', 'c'].indexOf(pick(r, ['a', 'b', 'c'], LATE_W))]++; t.hours += 7.6 + r() * 1.2 }
      else { t.onTime++; t.checkIn[pick(r, [0, 1, 2, 3], ON_TIME_W)]++; t.hours += 7.9 + r() * 1.3 }
    }
    for (const t of Object.values(byDept)) { t.hours = round2(t.hours / Math.max(1, t.onTime + t.late)); rows.push(t) }
  }
  write('attendance.json', rows)
  sources.attendance = { name: 'Generated daily attendance log', kind: 'synthetic', note: 'One record per department per working day for the IBM employees, Jun–Nov 2026.' }
}

// Aditya: finance, inventory, marketing, support, healthcare and education sample data (see domains.mjs)
for (const [name, { rows, source }] of Object.entries(generateDomains({ rng, pick, round2 }))) { write(`${name}.json`, rows); sources[name] = source }

write('sources.json', sources)
