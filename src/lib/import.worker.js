// Added for Aditya: parses uploaded spreadsheets in a Web Worker so large files never freeze the page.
import * as XLSX from 'xlsx'

// Aditya: SheetJS gives dates at local midnight, so read local parts; toISOString() shifted them a day back east of UTC.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

self.onmessage = async ({ data: { file, maxRows } }) => {
  try {
    const buf = await file.arrayBuffer()
    // Aditya: SheetJS reads a CSV's bytes as Latin-1, so UTF-8 text like "₹" became "â‚¹". Decode valid UTF-8 ourselves;
    // anything else (older Excel "CSV" files in the Windows code page) keeps the old path.
    const csv = /\.csv$/i.test(file.name)
    let text = null
    if (csv) try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { /* not UTF-8 */ }
    // Aditya: raw for CSV keeps cells as typed. SheetJS otherwise guesses US month-first dates (05/10/2026 became 10 May)
    // and leaves 13/10/2026 as text; parseDate in files.js reads them day-first instead.
    const opts = { cellDates: true, dense: true, raw: csv }
    const wb = text != null ? XLSX.read(text, { ...opts, type: 'string' }) : XLSX.read(buf, { ...opts, type: 'array' })
    const sheets = wb.SheetNames.map((name) => {
      const all = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: null, raw: true })
      // Dates become ISO strings; every other value is kept as plain data (never rendered as HTML).
      const rows = all.slice(0, maxRows).map((r) => {
        const o = {}
        for (const [k, v] of Object.entries(r)) o[String(k).trim()] = v instanceof Date ? iso(v) : v
        return o
      })
      return { name, rows, truncated: all.length > maxRows }
    }).filter((s) => s.rows.length)
    if (!sheets.length) throw new Error('That file has no rows of data.')
    self.postMessage({ ok: true, sheets })
  } catch (e) {
    self.postMessage({ ok: false, error: e.message || 'Could not read that file.' })
  }
}
