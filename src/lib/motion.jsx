// Added for Aditya: Anime.js presets (tile stagger, bar grow, number count-up), all skipped for reduced-motion users.
import { useEffect, useRef } from 'react'
import { animate, stagger } from 'animejs'

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tiles fade/slide in with a stagger and bars grow whenever `key` changes (tab switch, first load). */
export function useStaggerIn(ref, key) {
  useEffect(() => {
    const root = ref.current
    if (!root || reducedMotion()) return
    const a = animate(root.querySelectorAll('.tile'), { opacity: [0, 1], translateY: [18, 0], scale: [0.985, 1], delay: stagger(45), duration: 560, ease: 'outCubic' })
    const b = animate(root.querySelectorAll('.trk i'), { scaleX: [0, 1], delay: stagger(25, { start: 250 }), duration: 700, ease: 'outExpo' })
    return () => { a.revert(); b.revert() }
  }, [ref, key])
}

/** Animated number: counts from the previous value to the new one. */
export function CountUp({ value, format }) {
  const el = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const node = el.current
    if (!node) return
    if (reducedMotion() || !Number.isFinite(value)) { node.textContent = format(value); prev.current = value; return }
    const o = { v: prev.current }
    const a = animate(o, { v: value, duration: 900, ease: 'outExpo', onUpdate: () => { node.textContent = format(o.v) } })
    prev.current = value
    return () => { a.pause(); node.textContent = format(value) }
  }, [value, format])
  return <span ref={el}>{format(value)}</span>
}
