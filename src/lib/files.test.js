// Added for Aditya: checks the import boundary's type guessing and cell conversion.
import { describe, expect, it } from 'vitest'
import { coerce, combineFiles, inferType, parseDate } from './files.js'

describe('inferType', () => {
  it('detects numbers, dates and text', () => {
    expect(inferType([1, '2.5', null, 3])).toBe('number')
    expect(inferType(['2017-01-03', '2017-02-01'])).toBe('date')
    expect(inferType(['West', 4])).toBe('text')
    expect(inferType([null, ''])).toBe('text')
  })
})

describe('coerce', () => {
  it('converts cells to the mapped type', () => {
    expect(coerce('12.5', 'number')).toBe(12.5)
    expect(coerce('abc', 'number')).toBe(null)
    expect(coerce('Yes', 'bool')).toBe(true)
    expect(coerce('No', 'bool')).toBe(false)
    expect(coerce('2017-11-08T00:00:00Z', 'date')).toBe('2017-11-08')
    expect(coerce(7, 'text')).toBe('7')
    expect(coerce('', 'text')).toBe(null)
  })
})

// Aditya: Indian spreadsheets write dates day-first; these used to import as the wrong month, a day early, or blank.
describe('parseDate', () => {
  it('reads numeric dates day-first', () => {
    for (const s of ['05/10/2026', '5/10/2026', '05-10-2026', '05.10.2026', '05/10/26']) expect(parseDate(s)).toBe('2026-10-05')
    expect(parseDate('13/10/2026')).toBe('2026-10-13')
    expect(parseDate('31.12.2026')).toBe('2026-12-31')
  })
  it('falls back to month-first only when the day-first reading is impossible', () => {
    expect(parseDate('10/13/2026')).toBe('2026-10-13')
  })
  it('reads month names and ISO forms without a timezone shift', () => {
    for (const s of ['5 Oct 2026', '05-Oct-2026', '5 October 2026', 'Oct 5, 2026', '2026-10-05', '2026-10-05T23:30:00']) expect(parseDate(s)).toBe('2026-10-05')
    expect(parseDate('2026-07')).toBe('2026-07-01')
  })
  it('rejects impossible or non-dates', () => {
    for (const s of ['31/02/2026', '13/13/2026', 'Mumbai', '12345', '']) expect(parseDate(s)).toBe(null)
  })
  it('drives type guessing and conversion', () => {
    expect(inferType(['05/10/2026', '13/10/2026', '5 Oct 2026'])).toBe('date')
    expect(coerce('13/10/2026', 'date')).toBe('2026-10-13')
  })
})

describe('numbers typed in a CSV', () => {
  it('reads Indian grouping, rupee signs and percentages', () => {
    expect(coerce('1,23,456', 'number')).toBe(123456)
    expect(coerce('₹45,000', 'number')).toBe(45000)
    expect(coerce('Rs. 1,200.50', 'number')).toBe(1200.5)
    expect(coerce('12%', 'number')).toBe(0.12)
    expect(coerce('-2,500', 'number')).toBe(-2500)
    expect(inferType(['1,23,456', '₹500', '7'])).toBe('number')
    expect(coerce('Pune', 'number')).toBe(null)
  })
})

// Aditya: importing several files at once
describe('combineFiles', () => {
  const a = { name: 'jan.csv', sheets: [{ name: 'Sheet1', rows: [{ x: 1 }] }] }
  const b = { name: 'feb.xlsx', sheets: [{ name: 'Data', rows: [{ x: 2 }, { y: 3 }] }] }
  it('leaves a single file as it is', () => expect(combineFiles([a])).toEqual({ name: 'jan.csv', sheets: a.sheets }))
  it('puts a combined sheet first, then each file sheet', () => {
    const c = combineFiles([a, b])
    expect(c.name).toBe('2 files (jan.csv, feb.xlsx)')
    expect(c.sheets.map((s) => s.name)).toEqual(['All files combined', 'jan.csv · Sheet1', 'feb.xlsx · Data'])
    expect(c.sheets[0].rows).toEqual([{ x: 1 }, { x: 2 }, { y: 3 }])
    expect(c.sheets[0].truncated).toBe(false)
  })
})
