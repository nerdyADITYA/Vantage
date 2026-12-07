// Added for Aditya: app shell — top bar, hash-based tabs (deep links work on any static host),
// light/dark switch, loading screen and the sandbox notice (Aditya: now a banner at the top).
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { DataProvider, ThemeProvider, useData } from './store.jsx'
import { usePersisted } from './lib/prefs.js'
import { reducedMotion } from './lib/motion.jsx'
import { Logo, Moon, Sliders, Sun, Upload } from './components/Icons.jsx'
import { delMany, entries, keys, setMany } from 'idb-keyval'
import { setNumberSystem } from './lib/format.js'
import { makeBackup, MAX_BACKUP_BYTES, readBackup } from './lib/backup.js'
import { BrandButton, BrandMark, NO_BRAND } from './components/Brand.jsx'
// Aditya: each tab is its own file, so the first visit only downloads the tab it opens on
const Sales = lazy(() => import('./dashboards/Sales.jsx'))
const Manpower = lazy(() => import('./dashboards/Manpower.jsx'))
const Attendance = lazy(() => import('./dashboards/Attendance.jsx'))
const Builder = lazy(() => import('./dashboards/Builder.jsx'))
const Domain = lazy(() => import('./dashboards/Domain.jsx')) // Aditya: draws every extra domain from its config

// Aditya: the extra domain dashboards, listed under "More" in the top bar (ids match DOMAINS in dashboards/domains.js)
const MORE = [['finance', 'Finance'], ['inventory', 'Inventory'], ['marketing', 'Marketing'], ['support', 'Customer support'], ['healthcare', 'Healthcare'], ['education', 'Education']]
const TABS = [['sales', 'Sales', Sales], ['manpower', 'Manpower', Manpower], ['attendance', 'Attendance', Attendance],
  ...MORE.map(([id, label]) => [id, label, Domain]), ['builder', 'Chart builder', Builder]]
const tabFromHash = () => (TABS.find(([id]) => `#/${id}` === window.location.hash) ?? TABS[0])[0]

export default function App() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const [theme, setTheme] = usePersisted('vantage:theme', prefersDark ? 'dark' : 'light')
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  return (
    <ThemeProvider value={theme}>
      <DataProvider>
        <Shell theme={theme} setTheme={setTheme} />
      </DataProvider>
    </ThemeProvider>
  )
}

function Shell({ theme, setTheme }) {
  const { data, error } = useData()
  const [brand, setBrand] = usePersisted('vantage:brand', NO_BRAND) // Aditya: client name, logo and accent colour
  const [numbers, setNumbers] = usePersisted('vantage:numbers', 'indian') // Aditya: Cr/L or M/B, picked in Settings
  setNumberSystem(numbers) // Aditya: before the tabs render, so every formatter uses the chosen system
  const [tab, setTab] = useState(tabFromHash)
  const more = useRef(null)
  useEffect(() => {
    const onHash = () => { setTab(tabFromHash()); more.current?.removeAttribute('open') }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  // Aditya: a click outside the More menu or Escape closes it
  useEffect(() => {
    const away = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !more.current?.contains(e.target)) more.current?.removeAttribute('open') }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', away)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away) }
  }, [])
  // Aditya: the tile entry animation now runs in Bento, after a lazily loaded tab's tiles exist
  const Page = TABS.find(([id]) => id === tab)[2]

  return (
    <div className="app" style={brand.accent ? { '--hero': brand.accent } : undefined}>
      <div className="wrap">
        {/* Aditya: the sandbox notice and data sources moved from the footer to a highlighted banner at the top */}
        {data && (
          <div className="notice" role="note">
            <b>Sandbox · sample data · files you import never leave this browser.</b>
            <span>{Object.values(data.sources).map((s) => `${s.name} (${s.kind})`).join(' · ')}</span>
          </div>
        )}
        <header className="topbar">
          <div className="brand"><Logo />Vantage<BrandMark brand={brand} /></div>
          {/* Aditya: data-no-export keeps the controls out of page images; the brand and client mark stay in */}
          <nav className="tabs" aria-label="Dashboards" data-no-export="">
            {TABS.filter(([id]) => !MORE.some(([m]) => m === id)).map(([id, label]) => (
              <span key={id} style={{ display: 'contents' }}>
                {id === 'builder' && (
                  // Aditya: more domains in a menu so the tab row stays short; shows the open domain's name when one is active
                  <details className="menu more" ref={more}>
                    <summary className="tab" aria-current={MORE.some(([m]) => m === tab) ? 'page' : undefined}>{MORE.find(([m]) => m === tab)?.[1] ?? 'More'} ▾</summary>
                    <div className="pop" role="menu">
                      {MORE.map(([m, l]) => <a key={m} role="menuitem" className="mi" href={`#/${m}`} aria-current={tab === m ? 'page' : undefined}>{l}</a>)}
                    </div>
                  </details>
                )}
                <a className="tab" href={`#/${id}`} aria-current={tab === id ? 'page' : undefined}>{label}</a>
              </span>
            ))}
          </nav>
          <BrandButton brand={brand} setBrand={setBrand} />
          <div className="mode" role="group" aria-label="Colour mode" data-no-export="">
            <button aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun />Light</button>
            <button aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon />Dark</button>
          </div>
          <Settings numbers={numbers} setNumbers={setNumbers} />
          <a className="btn" href="#/builder" data-no-export=""><Upload />Import data</a>
        </header>
        {/* Aditya: keyed on the number system so charts redraw their labels in the new units */}
        <main key={numbers}>
          {error ? <p className="error" role="alert" style={{ marginTop: 34 }}>{error}. Run <code>npm run data</code> and reload.</p>
            : data ? <Suspense fallback={<Loader />}><Page data={data} domain={tab} /></Suspense> : <Loader />}
        </main>
      </div>
    </div>
  )
}

// Aditya: the top bar's Settings menu: number system, whole-app backup and restore, and Reset (which used to be its own button).
function Settings({ numbers, setNumbers }) {
  const menu = useRef(null)
  const file = useRef(null)
  const [msg, setMsg] = useState('')
  const close = () => menu.current?.removeAttribute('open')
  // Aditya: a click outside the menu or Escape closes it, like the tiles' own menus
  useEffect(() => {
    const away = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !menu.current?.contains(e.target)) close() }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', away)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', away) }
  }, [])

  async function backup() {
    close()
    try {
      const local = Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('vantage:')).map((k) => [k, localStorage.getItem(k)]))
      const idb = Object.fromEntries((await entries()).filter(([k]) => String(k).startsWith('vantage:')))
      const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup(local, idb))], { type: 'application/json' }))
      Object.assign(document.createElement('a'), { href: url, download: `vantage-backup-${new Date().toISOString().slice(0, 10)}.json` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) { setMsg(`Backup failed: ${e.message}`) }
  }

  async function restore(f) {
    if (file.current) file.current.value = ''
    if (!f) return
    try {
      if (f.size > MAX_BACKUP_BYTES) throw new Error('That file is over 200 MB.')
      let parsed
      try { parsed = JSON.parse(await f.text()) } catch { throw new Error("That file isn't a Vantage backup.") }
      const b = readBackup(parsed)
      if (!window.confirm('Replace everything in this browser with this backup? Your current data, views and settings will be lost.')) return
      await wipe(true)
      await setMany(Object.entries(b.idb))
      for (const [k, v] of Object.entries(b.local)) localStorage.setItem(k, v)
      window.location.reload()
    } catch (e) { setMsg(`Could not restore: ${e.message}`) }
  }

  async function reset() {
    close()
    if (!window.confirm('Clear all imported data, saved views, layouts, chart settings and branding? This cannot be undone. Use “Download backup” first if you may want them back.')) return
    await wipe(false)
    window.location.reload()
  }

  return (
    <div className="settings" data-no-export="">
      <details className="menu" ref={menu}>
        <summary className="btn ghost"><Sliders />Settings</summary>
        <div className="pop" role="menu">
          <div className="note" style={{ marginTop: 4 }}>Numbers</div>
          <div role="radiogroup" aria-label="Number format" className="seg" style={{ margin: '0 4px 6px' }}>
            <button role="radio" aria-checked={numbers === 'indian'} onClick={() => setNumbers('indian')}>₹ Cr · L</button>
            <button role="radio" aria-checked={numbers === 'international'} onClick={() => setNumbers('international')}>₹ M · B</button>
          </div>
          <hr />
          <button role="menuitem" className="mi" onClick={backup}>Download backup</button>
          <button role="menuitem" className="mi" onClick={() => { close(); file.current.click() }}>Restore from backup</button>
          <hr />
          <button role="menuitem" className="mi danger" onClick={reset}>Reset everything…</button>
          <p className="note">A backup holds imported data, saved views, layouts, chart settings and branding.</p>
        </div>
      </details>
      <input ref={file} type="file" accept=".json,application/json" className="sr-only" aria-label="Backup file" onChange={(e) => restore(e.target.files[0])} />
      {msg && <p role="alert" className="error settings-msg" onClick={() => setMsg('')}>{msg}</p>}
    </div>
  )
}

// Aditya: removes every vantage: key (IndexedDB + localStorage); Reset keeps the light/dark choice, a restore replaces it too
async function wipe(includeTheme) {
  try { await delMany((await keys()).filter((k) => String(k).startsWith('vantage:'))) } catch { /* storage blocked: nothing to clear */ }
  Object.keys(localStorage).filter((k) => k.startsWith('vantage:') && (includeTheme || k !== 'vantage:theme')).forEach((k) => localStorage.removeItem(k))
}

function Loader() {
  const bar = useRef(null)
  useEffect(() => {
    if (reducedMotion()) return
    const a = animate(bar.current, { translateX: ['-100%', '250%'], duration: 1100, loop: true, ease: 'inOutSine' })
    return () => a.revert()
  }, [])
  return <div className="loader" role="status"><Logo />Loading dashboards…<div className="bar"><i ref={bar} /></div></div>
}
