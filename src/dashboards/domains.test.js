// Added for Aditya: checks every extra domain's config against its generated sample data, so a typo in a column name
// or a chart default shows up here instead of as an empty tile.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aggregate } from '../lib/aggregate.js'
import { DOMAIN_NAMES, SCHEMAS } from '../store.jsx'
import { DOMAINS } from './domains.js'

const load = (n) => JSON.parse(readFileSync(new URL(`../../public/data/${n}.json`, import.meta.url), 'utf8'))
const clean = (s) => !/NaN|undefined|Infinity|null/.test(s)

describe.each(DOMAIN_NAMES)('%s dashboard', (name) => {
  const cfg = DOMAINS[name]
  const rows = load(cfg.dataset)

  it('has data with every required import column filled in', () => {
    expect(rows.length).toBeGreaterThan(100)
    for (const [key, , , req] of SCHEMAS[name].fields) if (req) expect(rows.every((r) => r[key] != null), key).toBe(true)
  })
  it('works out the hero, tiles and takeaways without gaps', () => {
    expect(Number.isFinite(cfg.hero.value(rows))).toBe(true)
    for (const [, v] of cfg.hero.stats(rows)) expect(clean(v), v).toBe(true)
    for (const t of cfg.tiles) {
      expect(clean(t.big(rows) + t.sub(rows))).toBe(true)
      const bars = t.bars(rows)
      expect(bars.length).toBeGreaterThan(0)
      expect(bars.every((d) => Number.isFinite(d.value))).toBe(true)
    }
    const insights = cfg.insights(rows)
    expect(insights.length).toBeGreaterThanOrEqual(2)
    for (const s of insights) expect(clean(s), s).toBe(true)
  })
  it('charts point at real groupings and metrics', () => {
    for (const c of cfg.charts) {
      const dim = cfg.dims.find((d) => d.key === c.defaults.groupBy)
      const metric = cfg.metrics.find((m) => m.key === c.defaults.metric)
      expect(dim, `${c.id} groupBy`).toBeTruthy()
      expect(metric, `${c.id} metric`).toBeTruthy()
      if (c.defaults.metric2) expect(cfg.metrics.some((m) => m.key === c.defaults.metric2), `${c.id} metric2`).toBe(true)
      const out = aggregate(rows, { groupBy: dim.get ?? dim.key, metric: metric.get ?? metric.key, agg: metric.agg ?? 'sum' })
      expect(out.length).toBeGreaterThan(1)
      expect(out.every((d) => Number.isFinite(d.value))).toBe(true)
    }
  })
})
