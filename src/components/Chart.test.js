// Added for Aditya: the screen-reader sentence every chart carries.
import { describe as group, expect, it } from 'vitest'
import { describe } from './Chart.jsx'

group('chart summary', () => {
  const f = (v) => `₹${v}`
  it('lists values and says how many more there are', () => {
    const data = Array.from({ length: 10 }, (_, i) => ({ name: `N${i}`, value: i }))
    expect(describe('bar', data, f)).toBe('Bar chart, 10 items. N0: ₹0; N1: ₹1; N2: ₹2; N3: ₹3; N4: ₹4; N5: ₹5; N6: ₹6; N7: ₹7; and 2 more.')
  })
  it('names both series when comparing', () => {
    expect(describe('line', [{ name: 'Jan', value: 1, value2: 2 }], f, [{ label: 'Revenue' }, { label: 'Profit', format: (v) => `${v}%` }]))
      .toBe('Line chart, 1 item. Jan: ₹1 Revenue, 2% Profit.')
  })
})
