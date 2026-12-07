// Added for Aditya: parses uploaded spreadsheets in a Web Worker so large files never freeze the page.
// Aditya: the parsing itself moved to workbook.js so it can be tested outside a worker.
import { readWorkbook } from './workbook.js'

self.onmessage = async ({ data: { file, maxRows } }) => {
  try {
    self.postMessage({ ok: true, sheets: readWorkbook(await file.arrayBuffer(), file.name, maxRows) })
  } catch (e) {
    self.postMessage({ ok: false, error: e.message || 'Could not read that file.' })
  }
}
