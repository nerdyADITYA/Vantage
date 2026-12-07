// Added for Aditya: checks the tile-ordering rules behind drag-to-reorder and saved layouts.
import { describe, expect, it } from 'vitest'
import { arrange, move } from './Layout.jsx'

describe('arrange', () => {
  it('keeps the saved order, drops tiles that no longer exist and appends new ones', () => {
    expect(arrange(['a', 'b', 'c', 'd'], ['c', 'gone', 'a'])).toEqual(['c', 'a', 'b', 'd'])
  })
  it('uses the default order when nothing is saved', () => {
    expect(arrange(['a', 'b'])).toEqual(['a', 'b'])
  })
})

describe('move', () => {
  it('drops after the target when dragging forward', () => {
    expect(move(['a', 'b', 'c', 'd'], 'a', 'c')).toEqual(['b', 'c', 'a', 'd'])
  })
  it('drops before the target when dragging back', () => {
    expect(move(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c'])
  })
  it('swaps neighbours either way', () => {
    expect(move(['a', 'b', 'c'], 'b', 'c')).toEqual(['a', 'c', 'b'])
    expect(move(['a', 'b', 'c'], 'b', 'a')).toEqual(['b', 'a', 'c'])
  })
})
