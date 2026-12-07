// Added for Aditya: everything that crosses the browser's file boundary — image export, data export,
// spreadsheet import (validated here, parsed in a worker) and generated templates.
// Aditya: html-to-image is loaded on first export instead of with every page (smaller first load)
const h2i = () => import('html-to-image')
import { slug } from './format.js'

export const ACCEPT = '.xlsx,.xls,.csv'
export const MAX_BYTES = 20 * 1024 * 1024
export const MAX_ROWS = 200_000

const save = (href, name) => {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}

// Buttons and popovers carry data-no-export so they never appear in the picture.
const imageOptions = (node, background) => ({
  pixelRatio: 2,
  cacheBust: true,
  backgroundColor: background ?? getComputedStyle(node).backgroundColor,
  filter: (n) => !(n instanceof HTMLElement && n.dataset.noExport !== undefined),
})

export async function exportImage(node, format, name) {
  const { toCanvas, toPng } = await h2i() // Aditya: toCanvas replaces toJpeg for the JPG fix below
  if (format !== 'jpg') return save(await toPng(node, imageOptions(node)), `${slug(name)}.${format}`)
  // Aditya: JPG has no transparency, so draw the tile onto the page colour. Passing that colour as html-to-image's
  // backgroundColor painted over the tile itself (the purple hero card came out black).
  const tile = await toCanvas(node, imageOptions(node))
  const out = Object.assign(document.createElement('canvas'), { width: tile.width, height: tile.height })
  const ctx = out.getContext('2d')
  ctx.fillStyle = getComputedStyle(document.body).backgroundColor
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(tile, 0, 0)
  save(out.toDataURL('image/jpeg', 0.95), `${slug(name)}.jpg`)
}

export const canCopyImage = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write

// Aditya: write to the clipboard straight away with a promise of the PNG. Rendering first and writing after meant the
// click's permission could expire (Chrome ~5 s) or be refused outright (Safari), failing with "Write permission denied".
export async function copyImage(node) {
  const png = h2i().then(({ toBlob }) => toBlob(node, imageOptions(node))).then((b) => b ?? Promise.reject(new Error('Could not render the image.')))
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
  } catch (e) {
    // Aditya: browsers or policies that block the clipboard otherwise surface a cryptic DOMException message.
    if (e.name === 'NotAllowedError') throw new Error('this browser blocked clipboard access. Use Download PNG instead.')
    throw e
  }
}

export async function exportRows(rows, name, format) {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Data')
  XLSX.writeFile(wb, `${slug(name)}.${format}`, { bookType: format })
}

/** Validate a user file, then parse it off the main thread. Resolves to [{ name, rows, truncated }]. */
export function parseSpreadsheet(file) {
  const ext = file.name.toLowerCase().match(/\.[^.]+$/)?.[0]
  if (!ACCEPT.split(',').includes(ext)) return Promise.reject(new Error('Please choose an .xlsx, .xls or .csv file.'))
  if (file.size > MAX_BYTES) return Promise.reject(new Error('That file is over 20 MB. Please choose a smaller file.'))
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./import.worker.js', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => { worker.terminate(); data.ok ? resolve(data.sheets) : reject(new Error(data.error)) }
    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || 'Could not read that file.')) }
    worker.postMessage({ file, maxRows: MAX_ROWS })
  })
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n) => String(n).padStart(2, '0')
function ymd(y, m, d) {
  if (y < 100) y += 2000
  const t = new Date(y, m - 1, d)
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null // rejects 31/02
}

/**
 * Aditya: read a typed date as the calendar date written, never via UTC (Date.parse + toISOString moved dates a day
 * back in India). Numeric dates are day-first, as Indian files write them; month-first is used only when the middle
 * number can't be a month (10/13/2026). Accepts 2026-10-05, 2026-10, 5/10/2026, 05-10-26, 05.10.2026,
 * 5 Oct 2026, 05-Oct-2026 and Oct 5, 2026. Returns YYYY-MM-DD or null.
 * shortcut: decides per value, so a whole US-format file is read day-first where ambiguous; detect per column if that comes up.
 */
export function parseDate(v) {
  const s = String(v).trim()
  let m
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/))) return ymd(+m[1], +m[2], +m[3])
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return ymd(+m[1], +m[2], 1)
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) return +m[2] > 12 ? ymd(+m[3], +m[1], +m[2]) : ymd(+m[3], +m[2], +m[1])
  const mon = (w) => MONTHS.indexOf(w.slice(0, 3).toLowerCase()) + 1
  if ((m = s.match(/^(\d{1,2})[\s-]([a-z]{3,9})[\s-,]+(\d{2}|\d{4})$/i)) && mon(m[2])) return ymd(+m[3], mon(m[2]), +m[1])
  if ((m = s.match(/^([a-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/i)) && mon(m[1])) return ymd(+m[3], mon(m[1]), +m[2])
  return null
}

// Aditya: CSV cells now arrive as typed text, so read 1,23,456 / ₹45,000 / 12% here (SheetJS used to). NaN if not a number.
export function toNumber(v) {
  if (typeof v === 'number') return v
  const s = String(v).trim().replace(/^(₹|Rs\.?)\s*/i, '').replace(/[,\s]/g, '')
  if (!s) return NaN
  return s.endsWith('%') ? Number(s.slice(0, -1)) / 100 : Number(s)
}

/** Guess a column's type from a sample of its values. */
export function inferType(values) {
  const sample = values.filter((v) => v != null && v !== '').slice(0, 200)
  if (!sample.length) return 'text'
  if (sample.every((v) => typeof v === 'number' || !Number.isNaN(toNumber(v)))) return 'number'
  if (sample.every((v) => typeof v === 'string' && parseDate(v))) return 'date' // Aditya: recognise Indian date spellings too
  return 'text'
}

/** Convert one cell to the type a column was mapped to. */
export function coerce(v, type) {
  if (v == null || v === '') return null
  if (type === 'number') { const n = toNumber(v); return Number.isFinite(n) ? n : null } // Aditya: accepts 1,23,456, ₹ and %
  if (type === 'bool') return /^(yes|true|y|1)$/i.test(String(v).trim())
  if (type === 'date') return parseDate(v) // Aditya: was Date.parse + toISOString, which read 05/10 as May and shifted dates a day
  return String(v)
}

// Aditya: auto-match a dashboard field to a file column by key or label, ignoring case, spaces and punctuation.
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '')
export const matchColumn = (columns, key, label) => columns.find((c) => norm(c) === norm(key) || norm(c) === norm(label)) ?? ''

export async function downloadTemplate(name, columns, sampleRows) {
  const rows = sampleRows.slice(0, 5).map((r) => Object.fromEntries(columns.map(([key, label]) => [label, r[key] ?? ''])))
  await exportRows(rows.length ? rows : [Object.fromEntries(columns.map(([, label]) => [label, '']))], `${name} template`, 'xlsx')
}

/**
 * Aditya: several imported files become one list of sheets: each file's sheets (named "file · sheet"), plus, first,
 * "All files combined" with every row from every sheet (columns are the union), capped at MAX_ROWS.
 */
export function combineFiles(files) {
  if (files.length === 1) return { name: files[0].name, sheets: files[0].sheets }
  const sheets = files.flatMap((f) => f.sheets.map((s) => ({ ...s, name: `${f.name} · ${s.name}` })))
  const rows = sheets.flatMap((s) => s.rows)
  const combined = { name: 'All files combined', rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS || sheets.some((s) => s.truncated) }
  return { name: `${files.length} files (${files.map((f) => f.name).join(', ')})`, sheets: [combined, ...sheets] }
}
