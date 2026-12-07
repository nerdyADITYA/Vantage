// Added for Aditya: guards the backup/restore format behind the Settings menu.
import { describe, expect, it } from 'vitest'
import { makeBackup, readBackup } from './backup.js'

describe('backup files', () => {
  it('round-trips vantage keys', () => {
    const b = JSON.parse(JSON.stringify(makeBackup({ 'vantage:brand': '{"name":"A"}' }, { 'vantage:views:sales': [{ name: 'v' }] })))
    expect(readBackup(b)).toEqual({ local: { 'vantage:brand': '{"name":"A"}' }, idb: { 'vantage:views:sales': [{ name: 'v' }] } })
  })
  it('drops keys that are not ours and non-string local values', () => {
    const b = makeBackup({ other: '1', 'vantage:x': 5, 'vantage:y': '"ok"' }, { evil: 1 })
    expect(readBackup(b)).toEqual({ local: { 'vantage:y': '"ok"' }, idb: {} })
  })
  it('rejects other files, newer versions and empty backups', () => {
    expect(() => readBackup({ app: 'vantage', kind: 'view' })).toThrow(/isn't a Vantage backup/)
    expect(() => readBackup({ ...makeBackup({}, {}), version: 99 })).toThrow(/newer version/)
    expect(() => readBackup(makeBackup({}, {}))).toThrow(/empty/)
  })
})
