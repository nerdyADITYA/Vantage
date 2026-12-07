// Added for Aditya: small persisted-state hook for the theme and per-chart customisation.
import { useCallback, useState } from 'react'

export function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try { const s = localStorage.getItem(key); return s == null ? initial : JSON.parse(s) } catch { return initial }
  })
  const set = useCallback((v) => {
    setValue((prev) => {
      const next = typeof v === 'function' ? v(prev) : v
      try { next === undefined ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(next)) } catch { /* storage full or blocked: keep in memory */ }
      return next
    })
  }, [key])
  return [value, set]
}
