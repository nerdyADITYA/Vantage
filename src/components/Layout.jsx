// Added for Aditya: user-controlled dashboard layout (drag to reorder, width, hide) and named saved views per tab.
// A saved view holds the layout, every chart's settings and, if the tab uses imported data, that data too.
import { Children, cloneElement, Fragment, isValidElement, useEffect, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { usePersisted } from '../lib/prefs.js'
import { useStaggerIn } from '../lib/motion.jsx'
import { useData } from '../store.jsx'

const SIZES = [['c1', '1'], ['c2', '2'], ['full', 'Full']]
const SPAN = /\b(c2|r2|full)\b/g
const chartKey = (id) => `vantage:chart:${id}`
const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }

/** Order the tiles: saved order first, then any tile the saved layout doesn't know (new charts) in default order. */
export function arrange(ids, order = []) {
  const known = order.filter((id) => ids.includes(id))
  return [...known, ...ids.filter((id) => !known.includes(id))]
}

/** Move `from` to the slot of `to` (after it when moving forward, before it when moving back). */
export function move(order, from, to) {
  if (from === to) return order
  const rest = order.filter((id) => id !== from)
  const at = rest.indexOf(to) + (order.indexOf(from) < order.indexOf(to) ? 1 : 0)
  return [...rest.slice(0, at), from, ...rest.slice(at)]
}

/**
 * Replaces `<div className="bento">`. Children with a `key` can be moved, resized and hidden; children without one
 * (e.g. the builder's Add chart row) stay fixed at the end. `datasets` names the store datasets this tab shows;
 * `custom` saves the builder's imported file instead.
 */
export default function Bento({ tab, datasets = [], custom = false, children }) {
  const { data } = useData()
  const grid = useRef(null)
  const [layout, setLayout] = usePersisted(`vantage:layout:${tab}`, null) // { order, size, hidden }
  const [active, setActive] = usePersisted(`vantage:view:${tab}`, '')
  const [views, setViews] = useState([])
  const [editing, setEditing] = useState(false)
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [rev, setRev] = useState(0) // bumped after loading a view so charts re-read their saved settings
  const [dragId, setDragId] = useState(null)
  const [msg, setMsg] = useState('')
  useStaggerIn(grid, rev)

  useEffect(() => { get(`vantage:views:${tab}`).then((v) => setViews(v ?? [])).catch(() => {}) }, [tab])
  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 2500) }

  const all = Children.toArray(children).filter(isValidElement)
  const idOf = (c) => String(c.key).replace(/^.*\$/, '')
  const movable = all.filter((c) => String(c.key).includes('$')) // toArray marks explicit keys with "$"
  const fixed = all.filter((c) => !movable.includes(c))
  const byId = Object.fromEntries(movable.map((c) => [idOf(c), c]))
  const order = arrange(Object.keys(byId), layout?.order)
  const hidden = (layout?.hidden ?? []).filter((id) => byId[id])
  const defSize = (c) => (/\bfull\b/.test(c.props.className) ? 'full' : /\bc2\b/.test(c.props.className) ? 'c2' : 'c1')
  const sizeOf = (id) => layout?.size?.[id] ?? defSize(byId[id])
  const update = (patch) => setLayout({ order, size: layout?.size ?? {}, hidden, ...patch })

  function snapshot(viewName) {
    const charts = {}
    for (const c of movable) if (c.props.id) charts[c.props.id] = readJSON(chartKey(c.props.id))
    const imported = Object.fromEntries(datasets.filter((n) => data.sources[n]?.kind === 'imported').map((n) => [n, { rows: data[n], fileName: data.sources[n].name }]))
    return { name: viewName, savedAt: new Date().toISOString(), layout: { order, size: layout?.size ?? {}, hidden }, charts, imported, custom: custom ? data.custom : undefined }
  }

  async function store(next, note) {
    setViews(next)
    try { await set(`vantage:views:${tab}`, next); flash(note) } catch { flash('Could not save. Is browser storage full or blocked?') }
  }

  async function saveAs(e) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    await store([...views.filter((v) => v.name !== n), snapshot(n)], `Saved “${n}”`)
    setActive(n); setNaming(false); setName('')
  }

  async function load(n) {
    setActive(n)
    const v = views.find((x) => x.name === n)
    if (!v) return
    for (const [id, s] of Object.entries(v.charts ?? {})) s ? localStorage.setItem(chartKey(id), JSON.stringify(s)) : localStorage.removeItem(chartKey(id))
    if (datasets.length) await data.setOverrides(Object.fromEntries(datasets.map((d) => [d, v.imported?.[d] ?? null])))
    if (custom) await data.setCustom(v.custom ?? null)
    setLayout(v.layout)
    setRev((r) => r + 1)
    flash(`Loaded “${n}”`)
  }

  const current = views.some((v) => v.name === active) ? active : ''

  return (
    <>
      <div className="viewbar" data-no-export="">
        <label className="sr-only" htmlFor={`view-${tab}`}>Saved view</label>
        <select id={`view-${tab}`} className="chip-select" value={current} onChange={(e) => e.target.value && load(e.target.value)}>
          <option value="">{views.length ? 'Choose a saved view…' : 'No saved views yet'}</option>
          {views.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
        {current && <button className="btn ghost sm" onClick={() => store(views.map((v) => (v.name === current ? snapshot(current) : v)), `Saved “${current}”`)}>Save</button>}
        {naming ? (
          <form onSubmit={saveAs} className="viewbar">
            <input className="chip-select" autoFocus maxLength={40} placeholder="Name this view" aria-label="View name" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn sm" disabled={!name.trim()}>Save view</button>
            <button type="button" className="btn ghost sm" onClick={() => setNaming(false)}>Cancel</button>
          </form>
        ) : <button className="btn ghost sm" onClick={() => { setNaming(true); setName(current ? `${current} copy` : '') }}>Save as new view</button>}
        {current && <button className="btn ghost sm" onClick={() => { if (confirm(`Delete the saved view “${current}”? This can't be undone.`)) { store(views.filter((v) => v.name !== current), `Deleted “${current}”`); setActive('') } }}>Delete</button>}
        <button className={`btn sm ${editing ? '' : 'ghost'}`} aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit layout'}</button>
        {msg && <span role="status" className="sub">{msg}</span>}
      </div>

      {editing && (
        <div className="viewbar edit-tray" data-no-export="">
          <span className="sub">Drag tiles to reorder them, or use the arrows.</span>
          {hidden.map((id) => <button key={id} className="btn ghost sm" onClick={() => update({ hidden: hidden.filter((h) => h !== id) })}>＋ {byId[id].props.title}</button>)}
          <button className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => setLayout(null)}>Reset layout</button>
        </div>
      )}

      <div className={`bento${editing ? ' editing' : ''}`} ref={grid}>
        <Fragment key={rev}>
          {order.filter((id) => !hidden.includes(id)).map((id, i, shown) => {
            const c = byId[id]
            const size = sizeOf(id)
            const tall = size === defSize(c) && /\br2\b/.test(c.props.className) ? ' r2' : ''
            return (
              <div key={id} className={`bento-item ${size}${tall}${dragId === id ? ' dragging' : ''}`} draggable={editing}
                onDragStart={(e) => { e.dataTransfer.setData('text/plain', id); e.dataTransfer.effectAllowed = 'move'; setDragId(id) }}
                onDragEnd={() => setDragId(null)}
                onDragOver={(e) => { if (editing && dragId) e.preventDefault() }}
                onDrop={(e) => { e.preventDefault(); if (dragId) update({ order: move(order, dragId, id) }); setDragId(null) }}>
                {editing && (
                  <div className="edit-bar">
                    <span aria-hidden="true" className="grip">⠿</span>
                    <b>{c.props.title}</b>
                    <button aria-label={`Move ${c.props.title} earlier`} disabled={i === 0} onClick={() => update({ order: move(order, id, shown[i - 1]) })}>←</button>
                    <button aria-label={`Move ${c.props.title} later`} disabled={i === shown.length - 1} onClick={() => update({ order: move(order, id, shown[i + 1]) })}>→</button>
                    <span role="radiogroup" aria-label={`Width of ${c.props.title}`} className="seg">
                      {SIZES.map(([s, l]) => <button key={s} role="radio" aria-checked={size === s} onClick={() => update({ size: { ...(layout?.size ?? {}), [id]: s } })}>{l}</button>)}
                    </span>
                    <button aria-label={`Hide ${c.props.title}`} onClick={() => update({ hidden: [...hidden, id] })}>Hide</button>
                  </div>
                )}
                {cloneElement(c, { className: (c.props.className ?? '').replace(SPAN, '').trim() })}
              </div>
            )
          })}
        </Fragment>
        {fixed}
      </div>
    </>
  )
}
