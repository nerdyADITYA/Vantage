// Added for Aditya: guards the aggregation every chart depends on.
import { describe, expect, it } from 'vitest'
import { aggregate, quarterOf, sum, distinct, weekOf } from './aggregate.js'

const rows = [
  { region: 'West', sales: 10, left: true },
  { region: 'West', sales: 30, left: false },
  { region: 'East', sales: 5, left: true },
  { region: 'South', sales: 1, left: false },
  { region: null, sales: 99, left: true },
]

describe('aggregate', () => {
  it('sums by group, largest first, skipping empty keys', () => {
    expect(aggregate(rows, { groupBy: 'region', metric: 'sales' })).toEqual([
      { name: 'West', value: 40 }, { name: 'East', value: 5 }, { name: 'South', value: 1 },
    ])
  })
  it('averages, counts and computes rates', () => {
    expect(aggregate(rows, { groupBy: 'region', metric: 'sales', agg: 'avg' })[0]).toEqual({ name: 'West', value: 20 })
    expect(aggregate(rows, { groupBy: 'region', agg: 'count' })[0]).toEqual({ name: 'West', value: 2 })
    expect(aggregate(rows, { groupBy: 'region', metric: 'left', agg: 'rate', sort: 'name' })).toEqual([
      { name: 'East', value: 1 }, { name: 'South', value: 0 }, { name: 'West', value: 0.5 },
    ])
  })
  it('keeps the top N and folds the rest into Other', () => {
    expect(aggregate(rows, { groupBy: 'region', metric: 'sales', topN: 1, other: true })).toEqual([
      { name: 'West', value: 40 }, { name: 'Other', value: 6 },
    ])
  })
  it('respects an explicit order', () => {
    expect(aggregate(rows, { groupBy: 'region', metric: 'sales', order: ['South', 'East', 'West'] }).map((d) => d.name)).toEqual(['South', 'East', 'West'])
  })
  it('helpers', () => {
    expect(quarterOf('2017-11-03')).toBe('2017 Q4')
    expect(sum(rows, 'sales')).toBe(145)
    expect(distinct(rows, 'region')).toBe(4)
  })
})

// Added for Aditya: week grouping in custom charts starts weeks on Monday.
describe('weekOf', () => {
  it('maps a date to the Monday that starts its week', () => {
    expect(weekOf('2026-10-05')).toBe('w/c 2026-10-05') // Monday
    expect(weekOf('2026-10-11')).toBe('w/c 2026-10-05') // Sunday
    expect(weekOf('2026-01-01')).toBe('w/c 2025-12-29') // crosses the year
  })
})
