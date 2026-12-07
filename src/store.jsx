// Added for Aditya: app-wide state — bundled datasets, user imports kept in IndexedDB, and the light/dark theme.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { del, get, set } from 'idb-keyval'

const NAMES = ['sales', 'employees', 'absences', 'attendance']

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
}

const DataCtx = createContext(null)
export const useData = () => useContext(DataCtx)

export function DataProvider({ children }) {
  const [base, setBase] = useState(null)
  const [imports, setImports] = useState({ overrides: {}, custom: null })
  const [error, setError] = useState(null)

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

  const restoreSamples = useCallback(async () => {
    setImports({ overrides: {}, custom: null })
    await Promise.all([del('vantage:overrides'), del('vantage:custom')]).catch(() => {})
  }, [])

  const value = useMemo(() => {
    if (!base) return null
    const sources = { ...base.sources }
    const data = {}
    for (const n of NAMES) {
      const o = imports.overrides[n]
      data[n] = o ? o.rows : base[n]
      if (o) sources[n] = { name: o.fileName, kind: 'imported', note: 'Your file. It stays in this browser.' }
    }
    return { ...data, sources, samples: base, custom: imports.custom, hasImports: !!imports.custom || Object.keys(imports.overrides).length > 0, replaceDataset, setOverrides, setCustom, restoreSamples } // Aditya: setOverrides exposed for saved views
  }, [base, imports, replaceDataset, setOverrides, setCustom, restoreSamples])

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
