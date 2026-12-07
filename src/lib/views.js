// Added for Aditya: turns a saved view into a shareable file and checks a file someone loads back in.
// A view file comes from outside the app, so everything in it is checked and copied field by field;
// anything unexpected is dropped or rejected rather than trusted.

export const VIEW_FILE_VERSION = 1
const SIZES = ['c1', 'c2', 'full']
const CHART_KEYS = { type: ['bar', 'hbar', 'line', 'area', 'pie'], agg: ['sum', 'avg', 'count'], sort: ['desc', 'asc', 'name'] }
const COLUMN_TYPES = ['text', 'number', 'date']

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v)
const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : undefined)
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, 200)) : [])
const prim = (v) => (v === null || ['string', 'number', 'boolean'].includes(typeof v) ? v : null)
const cleanRows = (rows) => {
  if (!Array.isArray(rows)) throw new Error('A dataset in this view file is not a list of rows.')
  return rows.filter(isObj).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [String(k).slice(0, 200), prim(v)])))
}

function cleanChart(c) {
  if (!isObj(c)) return null
  const out = {}
  for (const k of ['groupBy', 'metric', 'metric2', 'palette', 'title']) if (str(c[k], 120) !== undefined) out[k] = str(c[k], 120)
  for (const [k, allowed] of Object.entries(CHART_KEYS)) if (allowed.includes(c[k])) out[k] = c[k]
  if (Number.isFinite(c.topN)) out.topN = Math.max(0, Math.min(50, Math.round(c.topN)))
  for (const k of ['labels', 'grid']) if (typeof c[k] === 'boolean') out[k] = c[k]
  return out
}

/** The file written by "Download this view". */
export const viewFile = (tab, view) => ({ app: 'vantage', version: VIEW_FILE_VERSION, tab, view })

/**
 * Check a parsed view file for this tab and return a clean copy of its view.
 * datasets: the store datasets this tab may replace; custom: whether the tab keeps a Chart builder import.
 */
export function readViewFile(file, { tab, datasets = [], custom = false }) {
  if (!isObj(file) || file.app !== 'vantage' || !isObj(file.view)) throw new Error("That isn't a Vantage view file.")
  if (file.version !== VIEW_FILE_VERSION) throw new Error('That view file was made by a different version of Vantage.')
  if (file.tab !== tab) throw new Error(`That view is for the ${str(file.tab, 40) ?? 'another'} tab. Open that tab to load it.`)
  const v = file.view
  const name = str(v.name, 40)?.trim()
  if (!name) throw new Error('The view in that file has no name.')

  const l = isObj(v.layout) ? v.layout : null
  const layout = l && {
    order: strings(l.order),
    hidden: strings(l.hidden),
    size: Object.fromEntries(Object.entries(isObj(l.size) ? l.size : {}).filter(([, s]) => SIZES.includes(s)).map(([k, s]) => [k.slice(0, 200), s])),
  }
  const charts = Object.fromEntries(Object.entries(isObj(v.charts) ? v.charts : {}).map(([id, c]) => [id.slice(0, 200), cleanChart(c)]))
  const imported = {}
  for (const n of datasets) {
    const d = isObj(v.imported) ? v.imported[n] : null
    if (isObj(d)) imported[n] = { rows: cleanRows(d.rows), fileName: str(d.fileName, 200) ?? 'Imported file' }
  }
  let cust
  if (custom && isObj(v.custom)) {
    const columns = (Array.isArray(v.custom.columns) ? v.custom.columns : []).filter((c) => isObj(c) && typeof c.key === 'string' && COLUMN_TYPES.includes(c.type))
      .map((c) => ({ key: c.key.slice(0, 200), type: c.type }))
    if (!columns.length) throw new Error('The imported file in that view has no usable columns.')
    cust = { name: str(v.custom.name, 200) ?? 'Imported file', columns, rows: cleanRows(v.custom.rows), charts: strings(v.custom.charts).slice(0, 50) }
  }
  return { name, savedAt: str(v.savedAt, 40) ?? new Date().toISOString(), layout, charts, imported, custom: cust }
}
