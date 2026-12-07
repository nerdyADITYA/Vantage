// Added for Aditya: view files come from outside the app; check what is accepted, cleaned and refused.
import { describe, expect, it } from 'vitest'
import { readViewFile, viewFile } from './views.js'

const view = {
  name: 'Client review', savedAt: '2026-12-07T10:00:00.000Z',
  layout: { order: ['a', 'b'], size: { a: 'full', b: 'huge' }, hidden: ['c', 5] },
  charts: { 'sales-ship': { type: 'pie', topN: 99, labels: false, evil: '<script>', palette: 'plum' }, gone: null },
  imported: { sales: { rows: [{ sales: 10, note: { nested: true } }, 'junk'], fileName: 'mine.xlsx' }, employees: { rows: [], fileName: 'x' } },
}

describe('readViewFile', () => {
  it('round-trips a view and cleans what it does not expect', () => {
    const v = readViewFile(viewFile('sales', view), { tab: 'sales', datasets: ['sales'] })
    expect(v.name).toBe('Client review')
    expect(v.layout).toEqual({ order: ['a', 'b'], hidden: ['c'], size: { a: 'full' } })
    expect(v.charts['sales-ship']).toEqual({ type: 'pie', topN: 50, labels: false, palette: 'plum' })
    expect(v.charts.gone).toBe(null)
    expect(v.imported).toEqual({ sales: { rows: [{ sales: 10, note: null }], fileName: 'mine.xlsx' } }) // other tabs' data dropped
    expect(v.custom).toBeUndefined()
  })

  it('keeps a Chart builder import only on the builder tab', () => {
    const file = viewFile('builder', { name: 'B', custom: { name: 'f.csv', columns: [{ key: 'Month', type: 'date' }, { key: 'x', type: 'weird' }], rows: [{ Month: '2026-07-01' }], charts: ['c1'] } })
    const v = readViewFile(file, { tab: 'builder', custom: true })
    expect(v.custom).toEqual({ name: 'f.csv', columns: [{ key: 'Month', type: 'date' }], rows: [{ Month: '2026-07-01' }], charts: ['c1'] })
  })

  it('refuses files that are not views for this tab', () => {
    expect(() => readViewFile({ hello: 1 }, { tab: 'sales' })).toThrow("isn't a Vantage view file")
    expect(() => readViewFile(viewFile('manpower', view), { tab: 'sales' })).toThrow('for the manpower tab')
    expect(() => readViewFile({ ...viewFile('sales', view), version: 9 }, { tab: 'sales' })).toThrow('different version')
    expect(() => readViewFile(viewFile('sales', { ...view, name: '  ' }), { tab: 'sales' })).toThrow('no name')
    expect(() => readViewFile(viewFile('sales', { ...view, imported: { sales: { rows: 'nope' } } }), { tab: 'sales', datasets: ['sales'] })).toThrow('not a list of rows')
  })
})
