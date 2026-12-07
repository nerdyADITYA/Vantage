// Added for Aditya: checks the import boundary's type guessing and cell conversion.
import { describe, expect, it } from 'vitest'
import { coerce, inferType } from './files.js'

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
