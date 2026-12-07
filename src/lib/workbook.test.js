// Added for Aditya: tests for the import parsing (the code the Web Worker runs) and column auto-matching.
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { readWorkbook } from './workbook.js'
import { matchColumn } from './files.js'

const bytes = (s) => new TextEncoder().encode(s).buffer
const xlsx = (sheets) => {
  const wb = XLSX.utils.book_new()
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows, { cellDates: true }), name)
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}

describe('readWorkbook', () => {
  it('reads UTF-8 CSV text as written: ₹ headers intact, dates and amounts untouched for the app to read', () => {
    const [sheet] = readWorkbook(bytes('Date,Revenue (₹),Branch\n05/10/2026,"₹1,25,000", Pune \n13/10/2026,82500,Delhi\n'), 'test.csv', 100)
    expect(Object.keys(sheet.rows[0])).toEqual(['Date', 'Revenue (₹)', 'Branch'])
    expect(sheet.rows[0].Date).toBe('05/10/2026') // not turned into 10 May
    expect(sheet.rows[1].Date).toBe('13/10/2026')
    expect(sheet.rows[0]['Revenue (₹)']).toBe('₹1,25,000')
  })

  it('reads a UTF-8 CSV that starts with a byte-order mark (Excel "CSV UTF-8")', () => {
    const [sheet] = readWorkbook(bytes('﻿Name,Amount\nA,1\n'), 'bom.csv', 100)
    expect(Object.keys(sheet.rows[0])).toEqual(['Name', 'Amount'])
  })

  it('falls back for CSVs that are not UTF-8 (Windows code page)', () => {
    const latin1 = new Uint8Array([...'City,Note\nPune,caf'].map((c) => c.charCodeAt(0)).concat([0xe9, 10])).buffer
    const [sheet] = readWorkbook(latin1, 'old.csv', 100)
    expect(sheet.rows[0]).toEqual({ City: 'Pune', Note: 'café' })
  })

  it('turns real Excel date cells into the calendar date shown in Excel', () => {
    const [sheet] = readWorkbook(xlsx({ Log: [{ Date: new Date(2026, 9, 1), Staff: 5 }] }), 'log.xlsx', 100)
    expect(sheet.rows[0]).toEqual({ Date: '2026-10-01', Staff: 5 })
  })

  it('keeps every sheet that has rows, trims header spaces and truncates long sheets', () => {
    const sheets = readWorkbook(xlsx({ Orders: [{ ' Sales ': 1 }, { ' Sales ': 2 }, { ' Sales ': 3 }], Empty: [] }), 'two.xlsx', 2)
    expect(sheets.map((s) => s.name)).toEqual(['Orders'])
    expect(sheets[0].rows).toEqual([{ Sales: 1 }, { Sales: 2 }])
    expect(sheets[0].truncated).toBe(true)
  })

  it('refuses a file with no data rows', () => {
    expect(() => readWorkbook(bytes('Only,Headers\n'), 'empty.csv', 100)).toThrow('no rows of data')
  })
})

describe('matchColumn', () => {
  it('matches a field to a column by key or label, ignoring case and punctuation', () => {
    const cols = ['ORDER DATE', 'sub_category', 'Sales (₹)', 'Region']
    expect(matchColumn(cols, 'date', 'Order Date')).toBe('ORDER DATE')
    expect(matchColumn(cols, 'subCategory', 'Sub-Category')).toBe('sub_category')
    expect(matchColumn(cols, 'region', 'Region')).toBe('Region')
    expect(matchColumn(cols, 'profit', 'Profit')).toBe('')
  })
})
