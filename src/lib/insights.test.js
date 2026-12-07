// Added for Aditya: guards the written takeaways shown above each dashboard.
import { describe, expect, it } from 'vitest'
import { attendanceInsights, manpowerInsights, salesInsights } from './insights.js'

describe('insights', () => {
  it('sales: leading region, growth and loss-making categories', () => {
    const out = salesInsights({ total: 100, yoy: -0.12, latest: '2017', prev: '2016', profit: 5, profitYoy: null,
      byRegion: [{ name: 'West', value: 40 }, { name: 'East', value: 60 }], byCat: [{ name: 'Tech', value: 0.2 }, { name: 'Furniture', value: -0.05 }] })
    expect(out[0]).toMatch(/^West brings in 40% of revenue/)
    expect(out[1]).toBe('Revenue fell 12.0% in 2017 compared with 2016.')
    expect(out[2]).toBe('Furniture loses money (-5.0% margin).')
  })
  it('manpower: worst department and overtime multiple', () => {
    const out = manpowerInsights({ attr: 0.16, companyAttr: 0.16, attrByDept: [{ name: 'R&D', value: 0.14 }, { name: 'Sales', value: 0.21 }],
      otAttr: [{ name: 'With', value: 0.3 }, { name: 'Without', value: 0.1 }] })
    expect(out).toEqual(['Sales loses the most people: 21.0% attrition against 16.0% overall.', "People who work overtime leave 3.0× as often as those who don't."])
  })
  it('attendance: rate with trend, punctuality and top reason', () => {
    const out = attendanceInsights({ rate: 0.9, trend: { rate: 0.012, label: 'Sep' }, topReason: { name: 'Medical', share: 0.3 },
      onTimeByDept: [{ name: 'Ops', value: 0.8 }, { name: 'IT', value: 0.6 }] })
    expect(out[0]).toBe('90.0% of staff-days were at work, up 1.2 pts on Sep.')
    expect(out[2]).toMatch(/Medical \(30% of absence records\)/)
  })
})
