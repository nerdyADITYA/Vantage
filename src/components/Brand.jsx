// Added for Aditya: client branding — a client name, logo and accent colour shown in the top bar (and in page
// exports and printouts), so the same sandbox can be presented as each client's own dashboard. Kept in this browser.
import { useEffect, useRef, useState } from 'react'

export const NO_BRAND = { name: '', logo: '', accent: '' }
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
const LOGO_MAX = 300 * 1024

/** Contrast of white text on a #rrggbb colour (WCAG ratio). */
export function whiteContrast(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return 21
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16)))
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

/** The "for <client>" mark next to the Vantage logo. */
export function BrandMark({ brand }) {
  if (!brand.name && !brand.logo) return null
  return (
    <span className="client-mark">
      <span className="sub">for</span>
      {brand.logo && <img src={brand.logo} alt={brand.name ? '' : 'Client logo'} />}
      {brand.name && <b>{brand.name}</b>}
    </span>
  )
}

export function BrandButton({ brand, setBrand }) {
  const [open, setOpen] = useState(false)
  const [err, setErr] = useState('')
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close) }
  }, [open])

  function readLogo(f) {
    setErr('')
    if (!f) return
    if (!LOGO_TYPES.includes(f.type)) return setErr('Use a PNG, JPG, WebP or SVG image.')
    if (f.size > LOGO_MAX) return setErr('Use a logo under 300 KB.')
    const r = new FileReader()
    r.onload = () => setBrand({ ...brand, logo: r.result })
    r.onerror = () => setErr('Could not read that image.')
    r.readAsDataURL(f)
  }

  const lowContrast = brand.accent && whiteContrast(brand.accent) < 3
  return (
    <div ref={ref} style={{ position: 'relative' }} data-no-export="">
      <button className="btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}>Client</button>
      {open && (
        <div className="pop form" style={{ top: 44, right: 0, width: 290 }}>
          <label>Client name<input value={brand.name} maxLength={40} placeholder="e.g. Sharma Textiles" onChange={(e) => setBrand({ ...brand, name: e.target.value })} /></label>
          <label>Logo<input type="file" accept={LOGO_TYPES.join(',')} onChange={(e) => readLogo(e.target.files[0])} /></label>
          {brand.logo && <button className="mi" style={{ width: 'auto', padding: '0 4px', color: 'var(--clb)' }} onClick={() => setBrand({ ...brand, logo: '' })}>Remove logo</button>}
          <label>Accent colour
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="color" value={brand.accent || '#6d28d9'} onChange={(e) => setBrand({ ...brand, accent: e.target.value })} style={{ width: 48, height: 32, padding: 0 }} />
              {brand.accent && <button className="mi" style={{ width: 'auto', padding: '0 4px', color: 'var(--clb)' }} onClick={() => setBrand({ ...brand, accent: '' })}>Use default</button>}
            </span>
          </label>
          {lowContrast && <p className="note" role="status">White text on this colour is hard to read. Pick a darker shade.</p>}
          {err && <p className="error" role="alert">{err}</p>}
          <div className="checks"><button className="mi" style={{ width: 'auto', marginLeft: 'auto', padding: '0 4px', color: 'var(--clb)' }} onClick={() => setBrand(NO_BRAND)}>Clear branding</button></div>
          <p className="note">Shown in the top bar, page images and printouts. Stays in this browser.</p>
        </div>
      )}
    </div>
  )
}
