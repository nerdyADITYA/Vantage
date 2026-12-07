// Added for Aditya: app-wide state — bundled datasets, user imports kept in IndexedDB, and the light/dark theme.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { del, get, set } from 'idb-keyval'

const NAMES = ['sales', 'employees', 'absences', 'attendance']
// Aditya: the extra domain datasets load on first visit to their dashboard (or when a template needs sample rows)
export const DOMAIN_NAMES = ['finance', 'inventory', 'marketing', 'support', 'healthcare', 'education']

/** Columns a user file must map onto to replace a built-in dataset. [key, label, type, required] */
export const SCHEMAS = {
  sales: { label: 'Sales', fields: [
    ['date', 'Order Date', 'date', true], ['sales', 'Sales', 'number', true], ['profit', 'Profit', 'number', true],
    ['orderId', 'Order ID', 'text'], ['customerId', 'Customer ID', 'text'], ['region', 'Region', 'text'], ['state', 'State', 'text'],
    ['category', 'Category', 'text'], ['subCategory', 'Sub-Category', 'text'], ['segment', 'Segment', 'text'],
    ['shipMode', 'Ship Mode', 'text'], ['product', 'Product Name', 'text'], ['quantity', 'Quantity', 'number'], ['discount', 'Discount', 'number'],
  ] },
  employees: { label: 'Manpower', fields: [
    ['department', 'Department', 'text', true], ['attrition', 'Attrition', 'bool', true], ['jobRole', 'Job Role', 'text'],
    ['gender', 'Gender', 'text'], ['age', 'Age', 'number'], ['monthlyIncome', 'Monthly Income', 'number'],
    ['yearsAtCompany', 'Years At Company', 'number'], ['overTime', 'Over Time', 'bool'], ['jobSatisfaction', 'Job Satisfaction', 'number'],
  ] },
  attendance: { label: 'Attendance (daily log)', fields: [
    ['date', 'Date', 'date', true], ['department', 'Department', 'text', true], ['onTime', 'On Time', 'number', true],
    ['late', 'Late', 'number', true], ['leave', 'On Leave', 'number', true], ['absent', 'Absent', 'number', true], ['hours', 'Avg Hours', 'number'],
  ] },
  absences: { label: 'Absence records', fields: [
    ['reason', 'Reason', 'text', true], ['weekday', 'Weekday', 'text'], ['month', 'Month', 'number'], ['hours', 'Hours', 'number'],
  ] },
  // Aditya: columns for the extra domain dashboards, so people can load their own finance, stock, campaign, ticket, hospital or student data
  finance: { label: 'Finance (expenses)', fields: [
    ['date', 'Month', 'date', true], ['department', 'Department', 'text', true], ['category', 'Category', 'text', true],
    ['budget', 'Budget', 'number', true], ['actual', 'Actual', 'number', true], ['type', 'Type', 'text'],
  ] },
  inventory: { label: 'Inventory (stock)', fields: [
    ['product', 'Product', 'text', true], ['stock', 'Stock', 'number', true], ['reorderLevel', 'Reorder Level', 'number', true],
    ['unitCost', 'Unit Cost', 'number', true], ['category', 'Category', 'text'], ['warehouse', 'Warehouse', 'text'], ['sku', 'SKU', 'text'],
    ['supplier', 'Supplier', 'text'], ['monthlyDemand', 'Monthly Demand', 'number'], ['leadTimeDays', 'Lead Time Days', 'number'], ['lastRestocked', 'Last Restocked', 'date'],
  ] },
  marketing: { label: 'Marketing (campaigns)', fields: [
    ['date', 'Week', 'date', true], ['channel', 'Channel', 'text', true], ['spend', 'Spend', 'number', true], ['revenue', 'Revenue', 'number', true],
    ['region', 'Region', 'text'], ['campaign', 'Campaign', 'text'], ['impressions', 'Impressions', 'number'], ['clicks', 'Clicks', 'number'],
    ['leads', 'Leads', 'number'], ['conversions', 'Conversions', 'number'],
  ] },
  support: { label: 'Customer support (tickets)', fields: [
    ['date', 'Created', 'date', true], ['category', 'Category', 'text', true], ['priority', 'Priority', 'text', true],
    ['id', 'Ticket ID', 'text'], ['channel', 'Channel', 'text'], ['team', 'Team', 'text'], ['state', 'State', 'text'], ['status', 'Status', 'text'],
    ['firstResponseMins', 'First Response Mins', 'number'], ['resolutionHours', 'Resolution Hours', 'number'], ['slaBreached', 'SLA Breached', 'bool'], ['csat', 'CSAT', 'number'],
  ] },
  healthcare: { label: 'Healthcare (admissions)', fields: [
    ['date', 'Admission Date', 'date', true], ['department', 'Department', 'text', true], ['lengthOfStay', 'Length Of Stay', 'number', true],
    ['bill', 'Bill', 'number', true], ['id', 'Admission ID', 'text'], ['admissionType', 'Admission Type', 'text'], ['payer', 'Payer', 'text'],
    ['gender', 'Gender', 'text'], ['ageBand', 'Age Band', 'text'], ['readmitted', 'Readmitted', 'bool'], ['outcome', 'Outcome', 'text'],
  ] },
  education: { label: 'Education (results)', fields: [
    ['date', 'Term Start', 'date', true], ['programme', 'Programme', 'text', true], ['score', 'Score', 'number', true],
    ['studentId', 'Student ID', 'text'], ['term', 'Term', 'text'], ['year', 'Year', 'text'], ['campus', 'Campus', 'text'], ['gender', 'Gender', 'text'],
    ['scholarship', 'Scholarship', 'bool'], ['attendance', 'Attendance', 'number'], ['passed', 'Passed', 'bool'], ['feesDue', 'Fees Due', 'number'], ['feesPaid', 'Fees Paid', 'number'],
  ] },
}

const DataCtx = createContext(null)
export const useData = () => useContext(DataCtx)

export function DataProvider({ children }) {
  const [base, setBase] = useState(null)
  const [imports, setImports] = useState({ overrides: {}, custom: null })
  const [error, setError] = useState(null)
  const [extra, setExtra] = useState({}) // Aditya: domain datasets fetched so far
  const loading = useRef({})

  useEffect(() => {
    const url = (n) => `${import.meta.env.BASE_URL}data/${n}.json`
    Promise.all([...NAMES, 'sources'].map((n) => fetch(url(n)).then((r) => { if (!r.ok) throw new Error(`Could not load ${n} data`); return r.json() })))
      .then(([sales, employees, absences, attendance, sources]) => setBase({ sales, employees, absences, attendance, sources }))
      .catch((e) => setError(e.message))
    Promise.all([get('vantage:overrides'), get('vantage:custom')])
      .then(([overrides, custom]) => setImports({ overrides: overrides ?? {}, custom: custom ?? null }))
      .catch(() => { /* IndexedDB unavailable (private mode): imports simply won't persist */ })
  }, [])

  const replaceDataset = useCallback(async (name, rows, fileName) => {
    const overrides = { ...imports.overrides, [name]: { rows, fileName } }
    setImports((s) => ({ ...s, overrides }))
    await set('vantage:overrides', overrides).catch(() => {})
  }, [imports.overrides])

  // Aditya: set or clear several datasets in one update (loading a saved view); replaceDataset twice in a row would
  // let the second call overwrite the first from its stale copy of the overrides.
  const setOverrides = useCallback(async (patch) => {
    const overrides = { ...imports.overrides }
    for (const [n, o] of Object.entries(patch)) if (o) overrides[n] = o; else delete overrides[n]
    setImports((s) => ({ ...s, overrides }))
    await set('vantage:overrides', overrides).catch(() => {})
  }, [imports.overrides])

  const setCustom = useCallback(async (custom) => {
    setImports((s) => ({ ...s, custom }))
    await (custom ? set('vantage:custom', custom) : del('vantage:custom')).catch(() => {})
  }, [])

  // Aditya: fetch a domain dataset once; resolves to its sample rows
  const load = useCallback((name) => {
    loading.current[name] ??= fetch(`${import.meta.env.BASE_URL}data/${name}.json`)
      .then((r) => { if (!r.ok) throw new Error(`Could not load ${name} data`); return r.json() })
      .then((rows) => { setExtra((x) => ({ ...x, [name]: rows })); return rows })
      .catch((e) => { delete loading.current[name]; throw e })
    return loading.current[name]
  }, [])

  const restoreSamples = useCallback(async () => {
    setImports({ overrides: {}, custom: null })
    await Promise.all([del('vantage:overrides'), del('vantage:custom')]).catch(() => {})
  }, [])

  const value = useMemo(() => {
    if (!base) return null
    const sources = { ...base.sources }
    const data = {}
    // Aditya: core datasets, loaded domain datasets, and any imported replacement (even before its samples load)
    for (const n of new Set([...NAMES, ...Object.keys(extra), ...Object.keys(imports.overrides)])) {
      const o = imports.overrides[n]
      data[n] = o ? o.rows : base[n] ?? extra[n]
      if (o) sources[n] = { name: o.fileName, kind: 'imported', note: 'Your file. It stays in this browser.' }
    }
    return { ...data, sources, samples: { ...base, ...extra }, load, custom: imports.custom, hasImports: !!imports.custom || Object.keys(imports.overrides).length > 0, replaceDataset, setOverrides, setCustom, restoreSamples } // Aditya: setOverrides exposed for saved views; load for domain datasets
  }, [base, extra, imports, replaceDataset, setOverrides, setCustom, restoreSamples, load])

  return <DataCtx.Provider value={{ data: value, error }}>{children}</DataCtx.Provider>
}

// ---- theme ----
const ThemeCtx = createContext('light')
export const ThemeProvider = ThemeCtx.Provider
export const useTheme = () => useContext(ThemeCtx)

/** Chart colours per theme (DEVELOPMENT_PLAN.md §4.7). Categorical order is fixed and colour-blind checked. */
export const PALETTES = {
  plum: { label: 'Plum', light: ['#6d28d9', '#a78bfa', '#4c1d95', '#c4b5fd', '#8b5cf6', '#5b21b6', '#ddd6fe', '#7c3aed'], dark: ['#a78bfa', '#7c3aed', '#ddd6fe', '#6d28d9', '#c4b5fd', '#8b5cf6', '#ede9fe', '#5b21b6'] },
  vivid: { label: 'Vivid', light: ['#2370cd', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'], dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'] },
  warm: { label: 'Warm', light: ['#b45309', '#f59e0b', '#db2777', '#fbbf24', '#f472b6', '#92400e', '#fcd34d', '#be185d'], dark: ['#f59e0b', '#fde68a', '#f472b6', '#d97706', '#f9a8d4', '#fbbf24', '#fce7f3', '#db2777'] },
}
export function usePalette(name = 'vivid') {
  const theme = useTheme()
  return (PALETTES[name] ?? PALETTES.vivid)[theme]
}
