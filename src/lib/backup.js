// Added for Aditya: a whole-app backup (every vantage: key in localStorage and IndexedDB) so Reset can be undone,
// and a validator for restoring one. Only vantage: keys are ever read back, whatever else the file holds.
export const BACKUP_VERSION = 1
export const MAX_BACKUP_BYTES = 200 * 1024 * 1024
const ours = (k) => typeof k === 'string' && k.startsWith('vantage:')

export function makeBackup(local, idb, savedAt = new Date().toISOString()) {
  return { app: 'vantage', kind: 'backup', version: BACKUP_VERSION, savedAt, local, idb }
}

/** Check a parsed backup file; returns { local, idb } with only vantage: keys, or throws a readable error. */
export function readBackup(f) {
  if (!f || f.app !== 'vantage' || f.kind !== 'backup') throw new Error("That file isn't a Vantage backup.")
  if (f.version > BACKUP_VERSION) throw new Error('That backup is from a newer version of Vantage.')
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {})
  const local = Object.fromEntries(Object.entries(obj(f.local)).filter(([k, v]) => ours(k) && typeof v === 'string'))
  const idb = Object.fromEntries(Object.entries(obj(f.idb)).filter(([k]) => ours(k)))
  if (!Object.keys(local).length && !Object.keys(idb).length) throw new Error('That backup is empty.')
  return { local, idb }
}
