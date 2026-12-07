// Added for Aditya: the few stroke icons the UI uses (decorative; buttons carry aria-labels).
const P = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export const Download = () => <svg {...P}><path d="M8 2v8M4.5 7L8 10.5 11.5 7M2.5 13.5h11" /></svg>
export const Upload = () => <svg {...P}><path d="M8 11V3M4.5 6.5L8 3l3.5 3.5M2.5 13.5h11" /></svg>
export const Sliders = () => <svg {...P}><path d="M2 4h7M13 4h1M2 12h1M7 12h7" /><circle cx="11" cy="4" r="2" /><circle cx="5" cy="12" r="2" /></svg>
export const Sun = () => <svg {...P} width={14} height={14}><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></svg>
export const Moon = () => <svg {...P} width={14} height={14}><path d="M13.5 9.5A5.5 5.5 0 016.5 2.5a5.5 5.5 0 107 7z" /></svg>
export const Check = () => <svg {...P} width={14} height={14} strokeWidth={2}><path d="M3 8.5l3 3 7-7.5" /></svg>
export const FileIcon = () => <svg {...P} width={18} height={18}><path d="M4 1.5h6l3 3v10H4z" /><path d="M10 1.5V5h3" /></svg>
export const Rings = () => (
  <svg className="hero-rings" aria-hidden="true" width="320" height="320" viewBox="0 0 320 320">
    <g fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="2"><circle cx="160" cy="160" r="60" /><circle cx="160" cy="160" r="100" /><circle cx="160" cy="160" r="140" /></g>
  </svg>
)
export const Logo = () => (
  <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="15" fill="var(--hero)" style={{ fill: 'var(--hero)' }} /><path d="M9 10.5l6 10 6-10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
)
// Aditya: circular-arrow icon for the top bar's "Reset" button
export const Refresh = () => <svg {...P}><path d="M13.5 8A5.5 5.5 0 113 5M3 1.5V5h3.5" /></svg>
