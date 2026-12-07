// Added for Aditya: everything that crosses the browser's file boundary — image export, data export,
// spreadsheet import (validated here, parsed in a worker) and generated templates.
import { toBlob, toCanvas, toPng } from 'html-to-image' // Aditya: toCanvas replaces toJpeg for the JPG fix below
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
  const png = toBlob(node, imageOptions(node)).then((b) => b ?? Promise.reject(new Error('Could not render the image.')))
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

/** Guess a column's type from a sample of its values. */
export function inferType(values) {
  const sample = values.filter((v) => v != null && v !== '').slice(0, 200)
  if (!sample.length) return 'text'
  if (sample.every((v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))))) return 'number'
  if (sample.every((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v))) return 'date'
  return 'text'
}

/** Convert one cell to the type a column was mapped to. */
export function coerce(v, type) {
  if (v == null || v === '') return null
  if (type === 'number') { const n = Number(v); return Number.isFinite(n) ? n : null }
  if (type === 'bool') return /^(yes|true|y|1)$/i.test(String(v).trim())
  if (type === 'date') { const s = String(v); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : (Number.isNaN(Date.parse(s)) ? null : new Date(s).toISOString().slice(0, 10)) }
  return String(v)
}

export async function downloadTemplate(name, columns, sampleRows) {
  const rows = sampleRows.slice(0, 5).map((r) => Object.fromEntries(columns.map(([key, label]) => [label, r[key] ?? ''])))
  await exportRows(rows.length ? rows : [Object.fromEntries(columns.map(([, label]) => [label, '']))], `${name} template`, 'xlsx')
}
