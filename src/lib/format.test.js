// Added for Aditya: guards the rupee / Indian number formatting used across every dashboard.
import { describe, expect, it } from 'vitest'
import { money, num } from './format.js'

describe('Indian formatting', () => {
  it('formats money in crore, lakh and Indian grouping', () => {
    // Aditya: units are joined with a non-breaking space so chart labels don't wrap.
    expect(money(24_700_000)).toBe('₹2.47 Cr')
    expect(money(2_470_000)).toBe('₹24.70 L')
    expect(money(-120_000)).toBe('-₹1.20 L')
    expect(money(45_678.4)).toBe('₹45,678')
    expect(money(493.25)).toBe('₹493.25')
  })
  it('groups plain numbers the Indian way', () => {
    expect(num(1234567)).toBe('12,34,567')
  })
})

// Aditya: the international system switched on from the top bar
describe('international formatting', () => {
  it('uses million / billion and western grouping, then switches back', async () => {
    const { setNumberSystem, compact } = await import('./format.js')
    setNumberSystem('international')
    try {
      expect(money(24_700_000)).toBe('₹24.70 M')
      expect(money(2_470_000_000)).toBe('₹2.47 B')
      expect(num(1234567)).toBe('1,234,567')
      expect(compact(2_500_000)).toBe('2.5M')
    } finally { setNumberSystem('indian') }
    expect(compact(25_000_000)).toBe('2.5Cr')
  })
})
