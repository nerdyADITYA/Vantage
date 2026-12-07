// Added for Aditya: seeded sample data for the extra domain dashboards (finance, inventory, marketing, support,
// healthcare, education), so Vantage shows it isn't tied to sales and HR. Every figure is generated from a fixed seed
// (same output on every run), set in India, Jan 2025 – Nov 2026, with realistic seasonality (April appraisals,
// monsoon illness, Diwali peak). Nothing here is real data.

const pad = (n) => String(n).padStart(2, '0')
const MONTHS = [] // 'YYYY-MM' from Jan 2025 to Nov 2026
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) if (y < 2026 || m <= 11) MONTHS.push(`${y}-${pad(m)}`)
const daysIn = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate()
const monthNo = (ym) => +ym.slice(5, 7)
const growth = (ym) => 1 + 0.15 * (MONTHS.indexOf(ym) / 12) // ~15% a year
const STATES = [['Maharashtra', 20], ['Karnataka', 13], ['Delhi', 11], ['Tamil Nadu', 10], ['Uttar Pradesh', 10], ['Gujarat', 8], ['Telangana', 8], ['West Bengal', 7], ['Rajasthan', 5], ['Kerala', 4], ['Punjab', 4]]

export function generateDomains({ rng, pick, round2 }) {
  const out = {}
  // gaussian-ish noise around 1 (sum of uniforms), and a log-normal for skewed durations/amounts
  const noise = (r, spread) => 1 + spread * (r() + r() + r() - 1.5)
  const logn = (r, mean, sigma = 0.6) => mean * Math.exp(sigma * (r() + r() + r() - 1.5) * 1.4 - sigma * sigma / 2)
  const weightedDate = (r, monthWeight) => { const ym = pick(r, MONTHS, MONTHS.map(monthWeight)); return `${ym}-${pad(1 + Math.floor(r() * daysIn(ym)))}` }

  // ---------- Finance: monthly expense ledger, budget vs actual ----------
  {
    const r = rng(7001)
    const DEPTS = [['Sales', 1.3], ['Marketing', 0.9], ['Engineering', 1.6], ['Operations', 1.2], ['HR', 0.4], ['Finance & Admin', 0.5]]
    // [category, type, monthly base in ₹ for a 1.0 department, typical overrun]
    const CATS = [['Salaries', 'Opex', 42e5, 0.01], ['Rent & utilities', 'Opex', 6e5, 0.02], ['Software & cloud', 'Opex', 3.5e5, 0.09],
      ['Travel', 'Opex', 1.8e5, 0.06], ['Marketing & events', 'Opex', 2.5e5, 0.04], ['Equipment', 'Capex', 2e5, -0.05], ['Professional fees', 'Opex', 1.2e5, 0.03]]
    const rows = []
    for (const ym of MONTHS) {
      const appraisal = monthNo(ym) >= 4 ? 1.1 : 1 // April salary increments
      const yearsIn = +ym.slice(0, 4) - 2025
      for (const [department, size] of DEPTS) {
        for (const [category, type, base, overrun] of CATS) {
          const fit = category === 'Marketing & events' ? (department === 'Marketing' ? 4 : department === 'Sales' ? 1.5 : 0.15)
            : category === 'Software & cloud' && department === 'Engineering' ? 2.2 : category === 'Travel' && department === 'Sales' ? 2.5 : 1
          const festive = (monthNo(ym) === 10 || monthNo(ym) === 11) && (category === 'Marketing & events' || category === 'Travel') ? 1.5 : 1
          const yearEnd = monthNo(ym) === 3 && type === 'Capex' ? 2.4 : 1 // spend the budget before 31 March
          const budget = base * size * fit * (category === 'Salaries' ? appraisal * (1 + 0.1 * yearsIn) : growth(ym)) * festive * yearEnd
          const actual = budget * (1 + overrun * noise(r, 1.5) + 0.05 * (r() - 0.5) * 2)
          rows.push({ date: `${ym}-01`, department, category, type, budget: Math.round(budget * noise(r, 0.02)), actual: Math.round(actual) })
        }
      }
    }
    out.finance = { rows, source: { name: 'Generated expense & budget ledger', kind: 'synthetic', note: 'Monthly budget vs actual for six departments, Jan 2025 – Nov 2026.' } }
  }

  // ---------- Inventory: stock snapshot per product per warehouse (30 Nov 2026) ----------
  {
    const r = rng(7002)
    const CATALOG = {
      Electronics: [['Smartphone', 14500], ['Wireless earbuds', 1900], ['Power bank 20000 mAh', 1300], ['Smartwatch', 3200], ['LED TV 43"', 23000], ['Bluetooth speaker', 2100]],
      'Home & kitchen': [['Mixer grinder', 3300], ['Pressure cooker 5 L', 1900], ['Non-stick pan set', 1500], ['Water purifier', 9800], ['Ceiling fan', 2400], ['Air fryer', 5600]],
      Apparel: [['Cotton kurta', 650], ['Denim jeans', 900], ['Running shoes', 1800], ['Silk saree', 3200], ['T-shirt pack of 3', 700], ['Winter jacket', 2200]],
      Grocery: [['Basmati rice 5 kg', 520], ['Wheat atta 10 kg', 410], ['Sunflower oil 5 L', 690], ['Assam tea 1 kg', 380], ['Dry fruits 1 kg', 950], ['Masala combo pack', 260]],
      'Personal care': [['Herbal shampoo', 180], ['Face wash', 140], ['Toothpaste family pack', 160], ['Sunscreen SPF 50', 320], ['Coconut hair oil', 150], ['Deodorant', 190]],
    }
    const SUPPLIERS = { Electronics: ['Shenzhen Link Imports', 'Noida Electronics Hub'], 'Home & kitchen': ['Rajkot Appliances', 'Coimbatore Home Goods'], Apparel: ['Tiruppur Textiles', 'Surat Fabrics Co.'], Grocery: ['Punjab Agro Foods', 'Karnal Grain Traders'], 'Personal care': ['Baddi Care Products', 'Vapi Chem Labs'] }
    const WAREHOUSES = [['Mumbai (Bhiwandi)', 1.4], ['Delhi NCR (Gurugram)', 1.3], ['Bengaluru', 1.1], ['Chennai', 0.8], ['Kolkata', 0.7], ['Ahmedabad', 0.7]]
    const rows = []
    let n = 1000
    for (const [category, items] of Object.entries(CATALOG)) {
      const lead = { Electronics: 21, 'Home & kitchen': 12, Apparel: 15, Grocery: 5, 'Personal care': 8 }[category]
      for (const [product, unitCost] of items) {
        const sku = `SKU-${n++}`
        const popularity = logn(r, 1, 0.5) * (unitCost > 5000 ? 0.25 : unitCost > 1500 ? 0.6 : 1.4)
        for (const [warehouse, size] of WAREHOUSES) {
          const monthlyDemand = Math.max(2, Math.round(180 * popularity * size * noise(r, 0.4)))
          const reorderLevel = Math.round(monthlyDemand * (lead + 7) / 30)
          const state = r()
          const stock = state < 0.06 ? 0 : state < 0.22 ? Math.round(reorderLevel * r() * 0.9) : state < 0.85 ? Math.round(reorderLevel * (1 + r() * 2)) : Math.round(reorderLevel * (4 + r() * 4))
          const lastRestocked = `2026-${pad(pick(r, [8, 9, 10, 11], [1, 2, 4, 6]))}-${pad(1 + Math.floor(r() * 28))}`
          rows.push({ sku, product, category, warehouse, supplier: SUPPLIERS[category][Math.floor(r() * 2)], unitCost: Math.round(unitCost * noise(r, 0.05)), stock, reorderLevel, monthlyDemand, leadTimeDays: Math.max(2, Math.round(lead * noise(r, 0.5))), lastRestocked })
        }
      }
    }
    out.inventory = { rows, source: { name: 'Generated warehouse stock snapshot', kind: 'synthetic', note: '30 products in six Indian warehouses, as of 30 Nov 2026.' } }
  }

  // ---------- Marketing: weekly results per channel and region ----------
  {
    const r = rng(7003)
    // [channel, weekly spend per region ₹, cost per 1,000 impressions ₹, click rate, lead rate, close rate]
    const CHANNELS = [['Google Search', 60000, 350, 0.045, 0.05, 0.3], ['Meta (Facebook & Instagram)', 50000, 180, 0.012, 0.05, 0.22], ['YouTube', 30000, 120, 0.006, 0.03, 0.2],
      ['Email', 5000, 250, 0.03, 0.04, 0.25], ['Influencers', 25000, 250, 0.015, 0.04, 0.18], ['SEO & content', 8000, 300, 0.02, 0.08, 0.28]]
    const REGIONS = [['North', 1.1], ['South', 1.2], ['West', 1.25], ['East', 0.6]]
    const season = (m) => (m <= 3 ? 'New Year' : m <= 6 ? 'Summer' : m <= 9 ? 'Monsoon' : m <= 11 ? 'Diwali' : 'Year-end')
    const rows = []
    for (let t = Date.UTC(2025, 0, 6); t <= Date.UTC(2026, 10, 30); t += 7 * 864e5) {
      const date = new Date(t).toISOString().slice(0, 10)
      const m = monthNo(date.slice(0, 7))
      const festive = m === 10 || m === 11 ? 1.6 : m === 12 || m === 1 ? 1.1 : m >= 6 && m <= 8 ? 0.85 : 1
      for (const [channel, base, cpm, ctr, leadRate, close] of CHANNELS) {
        for (const [region, size] of REGIONS) {
          const spend = base * size * festive * growth(date.slice(0, 7)) * noise(r, 0.3)
          const impressions = spend / cpm * 1000 * noise(r, 0.2)
          const clicks = impressions * ctr * noise(r, 0.3)
          const leads = clicks * leadRate * noise(r, 0.4)
          const conversions = leads * close * (festive > 1.5 ? 1.25 : 1) * noise(r, 0.4)
          rows.push({ date, channel, region, campaign: `${channel.split(' ')[0]} · ${season(m)} ${date.slice(0, 4)}`, spend: Math.round(spend), impressions: Math.round(impressions), clicks: Math.round(clicks), leads: Math.round(leads), conversions: Math.round(conversions), revenue: Math.round(conversions * logn(r, 2600, 0.3)) })
        }
      }
    }
    out.marketing = { rows, source: { name: 'Generated weekly campaign results', kind: 'synthetic', note: 'Six channels in four regions, weekly, Jan 2025 – Nov 2026.' } }
  }

  // ---------- Customer support: ticket log ----------
  {
    const r = rng(7004)
    const CHANNELS = [['Email', 30, 240], ['Phone', 20, 1], ['Chat', 25, 3], ['WhatsApp', 18, 12], ['Web form', 7, 300]] // [channel, share, first response mins]
    const CATS = [['Delivery', 26, 20], ['Billing', 15, 14], ['Refund', 14, 40], ['Technical', 18, 30], ['Account', 12, 8], ['Product query', 15, 6]] // [category, share, typical hours]
    const PRIORITY = [['Low', 35, 72], ['Medium', 40, 24], ['High', 18, 12], ['Urgent', 7, 4]] // [priority, share, SLA hours]
    const rows = []
    for (let i = 0; i < 4500; i++) {
      const date = weightedDate(r, (ym) => growth(ym) * ([10, 11].includes(monthNo(ym)) ? 1.6 : 1))
      const [channel, , frt] = pick(r, CHANNELS, CHANNELS.map((c) => c[1]))
      const [category, , hrs] = pick(r, CATS, CATS.map((c) => c[1]))
      const [priority, , sla] = pick(r, PRIORITY, PRIORITY.map((p) => p[1]))
      const team = priority === 'Urgent' ? 'Escalations' : priority === 'High' ? pick(r, ['Tier 2', 'Escalations'], [8, 2]) : pick(r, ['Tier 1', 'Tier 2'], [8, 2])
      const open = date >= '2026-11-27' && r() < 0.6
      const rush = { Low: 1.3, Medium: 0.9, High: 0.4, Urgent: 0.12 }[priority] * ([10, 11].includes(monthNo(date.slice(0, 7))) ? 1.4 : 1)
      const resolutionHours = open ? null : round2(Math.max(0.2, logn(r, hrs * rush, 0.8)))
      const csat = open || r() > 0.68 ? null : Math.max(1, Math.min(5, Math.round(5.2 - resolutionHours / (sla * 1.2) - r() * 1.2)))
      rows.push({ id: `TK-${100001 + i}`, date, channel, category, priority, team, state: pick(r, STATES.map((s) => s[0]), STATES.map((s) => s[1])), firstResponseMins: Math.max(0, Math.round(logn(r, frt, 0.7))), resolutionHours, slaBreached: !open && resolutionHours > sla, csat, status: open ? 'Open' : 'Resolved' })
    }
    rows.sort((a, b) => a.date.localeCompare(b.date))
    out.support = { rows, source: { name: 'Generated support ticket log', kind: 'synthetic', note: '4,500 tickets across five channels, Jan 2025 – Nov 2026.' } }
  }

  // ---------- Healthcare: hospital admissions ----------
  {
    const r = rng(7005)
    // [department, share, mean stay days, mean bill ₹, 30-day readmission rate, monsoon factor]
    const DEPTS = [['Cardiology', 12, 5, 280000, 0.11, 1], ['Orthopaedics', 14, 4, 190000, 0.05, 1], ['General Medicine', 22, 3.5, 55000, 0.08, 1.7],
      ['Paediatrics', 13, 2.8, 38000, 0.05, 1.6], ['Obstetrics & Gynaecology', 13, 3, 65000, 0.03, 1], ['Oncology', 8, 6, 320000, 0.14, 1],
      ['Neurology', 8, 5, 160000, 0.09, 1], ['ENT', 10, 1.5, 35000, 0.03, 1.1]]
    const rows = []
    for (let i = 0; i < 3600; i++) {
      const [department, , stay, bill, readmit, monsoon] = pick(r, DEPTS, DEPTS.map((d) => d[1]))
      const date = weightedDate(r, (ym) => growth(ym) * ([7, 8, 9].includes(monthNo(ym)) ? monsoon : 1))
      const admissionType = pick(r, ['Emergency', 'Planned', 'Day care'], department === 'Cardiology' || department === 'Neurology' ? [55, 40, 5] : department === 'ENT' ? [10, 40, 50] : [35, 50, 15])
      const payer = pick(r, ['Self-pay', 'Private insurance', 'Government scheme', 'Corporate'], [30, 34, 26, 10])
      const gender = department === 'Obstetrics & Gynaecology' ? 'Female' : pick(r, ['Male', 'Female'], [52, 48])
      const ageBand = department === 'Paediatrics' ? '0–14' : department === 'Obstetrics & Gynaecology' ? pick(r, ['15–29', '30–44'], [55, 45])
        : pick(r, ['15–29', '30–44', '45–59', '60+'], department === 'Cardiology' || department === 'Oncology' ? [5, 20, 40, 35] : [22, 30, 28, 20])
      const lengthOfStay = admissionType === 'Day care' ? 0 : Math.max(1, Math.round(logn(r, stay * (admissionType === 'Emergency' ? 1.2 : 1), 0.5)))
      const amount = logn(r, bill, 0.45) * (admissionType === 'Day care' ? 0.35 : 1) * (payer === 'Government scheme' ? 0.6 : 1) * (ageBand === '60+' ? 1.15 : 1)
      rows.push({ id: `AD-${200001 + i}`, date, department, admissionType, payer, gender, ageBand, lengthOfStay, bill: Math.round(amount / 10) * 10, readmitted: r() < readmit * (ageBand === '60+' ? 1.4 : 1), outcome: pick(r, ['Recovered', 'Improved', 'Referred'], [82, 13, 5]) })
    }
    rows.sort((a, b) => a.date.localeCompare(b.date))
    out.healthcare = { rows, source: { name: 'Generated hospital admissions', kind: 'synthetic', note: '3,600 admissions across eight departments, Jan 2025 – Nov 2026.' } }
  }

  // ---------- Education: student results per term ----------
  {
    const r = rng(7006)
    // [programme, years, fee per term ₹, mean score, share]
    const PROGRAMMES = [['B.Com', 3, 35000, 62, 22], ['BBA', 3, 60000, 64, 15], ['B.Sc Computer Science', 3, 55000, 60, 18], ['B.Tech Mechanical', 4, 95000, 57, 14], ['BA Economics', 3, 28000, 63, 16], ['MBA', 2, 160000, 66, 15]]
    const CAMPUSES = [['Pune', 1.3], ['Jaipur', 1], ['Kochi', 0.8], ['Lucknow', 0.9]]
    const TERMS = [['2025-01-01', 'Jan–Jun 2025'], ['2025-07-01', 'Jul–Dec 2025'], ['2026-01-01', 'Jan–Jun 2026'], ['2026-07-01', 'Jul–Dec 2026']]
    // 950 students on roll in Jan 2025, plus a first-year batch joining in Jan 2026
    const students = Array.from({ length: 1250 }, (_, i) => {
      const [programme, years, fee, mean] = pick(r, PROGRAMMES, PROGRAMMES.map((p) => p[4]))
      const startTerm = i < 950 ? 0 : 2
      return { id: `ST-${30001 + i}`, programme, years, fee, mean: mean - 6, startTerm, campus: pick(r, CAMPUSES.map((c) => c[0]), CAMPUSES.map((c) => c[1])), gender: pick(r, ['Female', 'Male'], [49, 51]), scholarship: r() < 0.18, startYear: startTerm ? 1 : pick(r, [1, 2, 3, 4], [30, 27, 24, 19]), engagement: noise(r, 0.5) }
    })
    const rows = []
    TERMS.forEach(([date, term], ti) => {
      for (const s of students) {
        if (ti < s.startTerm) continue // not joined yet
        const year = s.startYear + Math.floor((ti - s.startTerm) / 2)
        if (year > s.years) continue // graduated
        const attendance = Math.max(0.35, Math.min(1, 0.8 * s.engagement + 0.08 * (r() - 0.5) * 2))
        const score = Math.max(5, Math.min(100, Math.round(s.mean + 45 * (attendance - 0.8) + (s.scholarship ? 6 : 0) + 22 * (r() + r() - 1))))
        const feesDue = Math.round(s.fee * (s.scholarship ? 0.5 : 1) * (1 + 0.06 * Math.floor(ti / 2)))
        const paid = r() < 0.86 ? feesDue : Math.round(feesDue * pick(r, [0, 0.25, 0.5, 0.75], [1, 2, 4, 3]))
        rows.push({ studentId: s.id, date, term, programme: s.programme, year: `Year ${year}`, campus: s.campus, gender: s.gender, scholarship: s.scholarship, attendance: round2(attendance), score, passed: score >= 40, feesDue, feesPaid: paid })
      }
    })
    out.education = { rows, source: { name: 'Generated student results', kind: 'synthetic', note: 'Six programmes on four campuses, four terms from Jan 2025.' } }
  }

  return out
}
