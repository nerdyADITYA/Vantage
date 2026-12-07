// Added for Aditya: app shell — top bar, hash-based tabs (deep links work on any static host),
// light/dark switch, loading screen and the sandbox footer.
import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { DataProvider, ThemeProvider, useData } from './store.jsx'
import { usePersisted } from './lib/prefs.js'
import { reducedMotion, useStaggerIn } from './lib/motion.jsx'
import { Logo, Moon, Sun, Upload } from './components/Icons.jsx'
import Sales from './dashboards/Sales.jsx'
import Manpower from './dashboards/Manpower.jsx'
import Attendance from './dashboards/Attendance.jsx'
import Builder from './dashboards/Builder.jsx'

const TABS = [['sales', 'Sales', Sales], ['manpower', 'Manpower', Manpower], ['attendance', 'Attendance', Attendance], ['builder', 'Chart builder', Builder]]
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
  const [tab, setTab] = useState(tabFromHash)
  const page = useRef(null)
  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useStaggerIn(page, data ? tab : null)
  const Page = TABS.find(([id]) => id === tab)[2]

  return (
    <div className="app">
      <div className="wrap">
        <header className="topbar">
          <div className="brand"><Logo />Vantage</div>
          <nav className="tabs" aria-label="Dashboards">
            {TABS.map(([id, label]) => <a key={id} className="tab" href={`#/${id}`} aria-current={tab === id ? 'page' : undefined}>{label}</a>)}
          </nav>
          <div className="mode" role="group" aria-label="Colour mode">
            <button aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun />Light</button>
            <button aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon />Dark</button>
          </div>
          <a className="btn" href="#/builder"><Upload />Import data</a>
        </header>
        <main ref={page}>
          {error ? <p className="error" role="alert" style={{ marginTop: 34 }}>{error}. Run <code>npm run data</code> and reload.</p>
            : data ? <Page data={data} /> : <Loader />}
        </main>
        {data && (
          <footer className="foot">
            <span>Sandbox · sample data · files you import never leave this browser.</span>
            <span>{Object.values(data.sources).map((s) => `${s.name} (${s.kind})`).join(' · ')}</span>
          </footer>
        )}
      </div>
    </div>
  )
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
