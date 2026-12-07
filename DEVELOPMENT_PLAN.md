# Vantage — Business Insights Sandbox

**Development plan** · React + Vite · Recharts · Anime.js · no backend

Vantage is a client-facing demo dashboard. It runs entirely in the browser, so it can be hosted as static files and shared with prospects as a link. Visitors can explore sample company data across several dashboards, import their own Excel or CSV file, change how charts are drawn, and export any chart as PNG or JPG.

---

## 1. Goals and non-goals

**Goals**
- Several dashboards in tabs: Overview, Sales, Manpower, Attendance.
- No server: data is bundled as static files, and user data stays in the browser.
- Smooth, polished loading and transitions so it works as a sales showcase.
- Users can import `.xlsx`, `.xls` or `.csv`, map columns, and build their own charts.
- Users can export any chart as PNG or JPG, and the filtered data as CSV or XLSX.
- Hosted free on GitHub Pages, Netlify or Vercel.

**Non-goals (v1)**
- No login, accounts, saving to a database or sharing between users.
- No live data feeds. Kaggle is used only once, at build time (see §3).

---

## 2. Tech stack

| Concern | Choice | Why |
|---|---|---|
| Build / dev server | **Vite** (React template, JavaScript or TypeScript) | Requested; fast; outputs static files |
| UI | **React 19** | Requested |
| Charts | **Recharts** | Requested; draws SVG, which exports cleanly |
| Animation | **Anime.js v4** (`import { animate, stagger } from 'animejs'`) | Requested; KPI count-ups, card staggers, tab transitions |
| Excel / CSV parsing and export | **SheetJS (`xlsx`)** | Reads xlsx/xls/csv in the browser. Install from the SheetJS CDN tarball, because the npm-registry copy is outdated |
| Chart to image | **html-to-image** (`toPng`, `toJpeg`) | Small; turns a chart's DOM node into an image |
| State | React `useState` / `useReducer` + one Context | Enough for 4 tabs; no Redux |
| Persistence | `localStorage` (settings), IndexedDB via `idb-keyval` (imported datasets) | Keeps user data across reloads without a server |
| Styling | Plain CSS with CSS variables (light/dark theme) | No extra framework needed |
| Tabs / routing | Tab state kept in the URL hash (`#/sales`) | Deep links work on any static host, no router library |

---

## 3. Data sources (Kaggle)

Kaggle downloads need a logged-in account or API key, so the site **cannot fetch from Kaggle at runtime** without a backend. Instead:

1. Download each CSV once, by hand or with the Kaggle CLI.
2. Run `scripts/prepare-data.mjs` to drop unused columns, fix dates and types, and write compact JSON to `public/data/`.
3. The app loads `public/data/*.json` with `fetch` at startup.

| Dashboard | Dataset | Size | Key fields |
|---|---|---|---|
| **Sales** | *Sample Superstore* (Kaggle, e.g. `vivek468/superstore-dataset-final`) | ~10k orders, 2014–2017 | Order Date, Region, State, Category, Sub-Category, Segment, Sales, Profit, Quantity, Discount, Ship Mode |
| **Manpower** | *IBM HR Analytics Employee Attrition & Performance* (`pavansubhasht/ibm-hr-analytics-attrition-dataset`) | 1,470 employees, 35 columns | Department, JobRole, Age, Gender, MonthlyIncome, YearsAtCompany, Attrition, JobSatisfaction, PerformanceRating, OverTime |
| **Attendance** | *Absenteeism at Work* (UCI dataset 445, mirrored on Kaggle) | 740 absence records, 2007–2010 | Reason for absence, Month, Day of week, Season, Absenteeism time in hours, Workload, Age |
| **Attendance (daily)** | **Generated**: a seeded script builds daily check-in/out logs for the IBM employees over 6 months | ~130k rows, pre-aggregated to daily totals | Date, EmployeeId, Department, Status (Present / Late / Leave / Absent), CheckIn, CheckOut, Hours |

Why a generated attendance log: no well-known, clearly licensed Kaggle dataset has daily check-in records. The UCI absenteeism data gives real absence *reasons and patterns*, and the generated log gives the daily calendar view clients expect. Its rates are calibrated to the UCI data. Label it **"synthetic"** in the UI.

**Licence check (must do before publishing):** Kaggle uploaders set their own licence, and Superstore and IBM HR are re-uploads of Tableau and IBM sample data. Open each Kaggle page, note the licence field, and record it in `public/data/SOURCES.md` and in the app's "About the data" panel. UCI Absenteeism is CC BY 4.0, so credit it. IBM HR is fictional data created by IBM. If a licence is unclear for commercial demo use, swap in the generated equivalent (same columns), which the prepare script can produce.

---

## 4. Features

### 4.1 Global shell
- Top bar: logo, tab navigation, theme toggle, **Import data** button, **About the data**.
- Global filter bar per tab: date range, plus that tab's dimension filters (region, department, and so on).
- Responsive grid: 4 columns on desktop, 2 on tablet, 1 on mobile.
- Loading screen: Anime.js logo/progress animation while JSON loads.

### 4.2 Dashboards

**Overview**: headline KPIs from every tab (revenue, profit margin, headcount, attrition rate, attendance rate), each with a sparkline. Clicking a card jumps to its tab.

**Sales**
- KPIs: Total Sales, Profit, Margin %, Orders, Avg Order Value (with change vs previous period).
- Monthly sales and profit trend (Line/Area, with year-over-year toggle).
- Sales by Category, then Sub-Category drill-down (Bar).
- Sales by Region (Pie/Donut) and top 10 states (horizontal Bar).
- Discount vs Profit (Scatter).
- Segment × Ship Mode (stacked Bar).

**Manpower**
- KPIs: Headcount, Attrition %, Avg tenure, Avg monthly income, Overtime %.
- Headcount by department and job role (Bar / Treemap).
- Age distribution (histogram) and gender split (Donut).
- Attrition by department, overtime and satisfaction (stacked Bar).
- Income vs years at company (Scatter, coloured by attrition).
- Performance and satisfaction spread (Radar).

**Attendance**
- KPIs: Attendance rate, Late arrivals, Leave days, Avg working hours.
- Daily attendance trend (Area) and calendar heatmap (custom grid of cells).
- Status mix by department (stacked Bar).
- Absence reasons (Bar, from UCI) and absence by day of week and season.
- Hours distribution (histogram).

### 4.3 Chart customisation ("manipulate the representation")
Every chart card has a ⚙ menu:
- **Chart type** switch where it makes sense (Bar ↔ Line ↔ Area; Pie ↔ Donut ↔ Bar).
- **Metric** (e.g. Sales / Profit / Quantity) and **aggregation** (sum, average, count).
- **Group by** dimension and **Top N** / sort order.
- **Colour palette** (3–4 preset palettes) and toggles for legend, grid and data labels.
- **Reset** to default.

Settings are saved per chart in `localStorage`.

### 4.4 Data import (Excel / CSV)
1. The user drops a file or picks one (`.xlsx`, `.xls`, `.csv`, size limit about 20 MB, checked before parsing).
2. SheetJS parses it in a **Web Worker** so the page does not freeze. The user picks a sheet if there are several.
3. **Column mapping** step: the app guesses each column's type (date, number, text) and the user confirms. Show a 10-row preview.
4. Two ways to use the import:
   - **Replace a built-in dataset**: if the columns match a template (e.g. Sales), the Sales tab re-renders with the user's data.
   - **Custom tab**: a "Chart builder" tab where the user adds chart cards and picks X, Y, chart type and aggregation.
5. Imported data is stored in IndexedDB, with "Clear my data" and "Restore sample data" buttons.
6. Downloadable **template files** (`/templates/sales-template.xlsx`, and so on) show the expected columns.

Validation at this boundary: reject unknown file types, cap rows (e.g. 200k), treat every cell as text until mapped, and never render cell contents as HTML.

### 4.5 Export
- Every chart card: **Download PNG** or **Download JPG** (white or theme background, 2× pixel ratio for sharp images), with the chart title and filter summary in the image.
- **Export dashboard**: the whole tab as one PNG.
- **Export data**: the current filtered table as CSV or XLSX (SheetJS).
- **Copy image to clipboard** (via `navigator.clipboard.write`, where the browser supports it).

### 4.6 Animation (Anime.js)
| Moment | Animation |
|---|---|
| App load | Logo draw / progress bar, then cards fade up with a stagger |
| KPI cards | Number count-up from 0, and on every filter change |
| Tab switch | Outgoing grid fades/slides out, incoming cards stagger in |
| Chart card mount | Scale-in plus fade. Recharts' own draw animation handles the series |
| Import flow | Step-to-step slide; success check-mark draw |

Respect `prefers-reduced-motion`: skip the animations and show final values at once.

### 4.7 Visual design: Plum Bento (chosen)

Reference mockups: [Vantage Dashboard Designs](https://claude.ai/artifact/TJecHfjEpLekVXcqd6Xi2R). The "Chosen: Bento in Plum, all screens" row is the spec. The earlier rows are rejected directions, kept for reference.

**Layout**
- Floating, fully rounded top bar: logo, centred pill tabs (the active tab is filled with the ink colour), Light/Dark switch, **Import data** button.
- Page title at 44px plus a one-line data source; filter chips and **Export** on the right.
- A 4-column bento grid with a 16px gap and 24px tile corners. Each dashboard has:
  - one **hero tile** (2×2, plum) with the headline number at about 100px;
  - one **warm tile** and one **cool tile** for secondary figures;
  - white **chart tiles**;
  - one **dark tile** for a feature chart.
- Below 900px the grid collapses to 1 column.
- Font: **Manrope** (400–800), from Google Fonts or self-hosted for exports.

**Theme tokens** (CSS variables on the app root; the Light/Dark switch swaps the set, saved in `localStorage`, defaulting to `prefers-color-scheme`)

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | `#F1EEF6` | `#0E0918` | Page background |
| `--sf` | `#FFFFFF` | `#1A1229` | Tiles, top bar |
| `--ink` / `--mu` | `#1A1030` / `#5B5670` | `#F1ECFA` / `#B3A9C9` | Text / muted text |
| `--hero` | `#5B21B6` | `#6D28D9` | Hero tile, primary buttons, logo |
| `--wm` / `--wmi` / `--wmb` | `#FFF1C2` / `#422006` / `#B45309` | `#3A2A0C` / `#FDE9B0` / `#F59E0B` | Warm tile background / text / bars |
| `--cl` / `--cli` / `--clb` | `#EDE4FF` / `#2E1065` / `#6D28D9` | `#2B1A4D` / `#E9DDFF` / `#A78BFA` | Cool tile background / text / bars |
| `--dk` | `#1C1030` | `#231638` | Dark feature tile |
| Hero accents | `#FDE68A`, `#F9A8D4` | same | Highlights inside the hero tile |

**Chart colours** (from a palette checked for colour-blind readers; never reuse status colours as series)
- Categorical series 1–4, in this fixed order:
  - Light: `#2370cd`, `#f47230`, `#00b894`, `#f2a600`
  - Dark: `#338ced`, `#e76624`, `#00a888`, `#d28e05`
- Ordered scales (e.g. satisfaction):
  - Light, from low to high: `#84b9f3`, `#519ced`, `#2370cd`, `#0f4a96`
  - Dark: the same idea reversed, with brighter meaning higher.
- Every chart tile has a title, a one-line takeaway and the customise/download buttons. Label values directly where there are 4 or fewer series.

---

## 5. Project structure

```
Vantage/
├─ public/
│  ├─ data/            sales.json, employees.json, absenteeism.json, attendance-daily.json, SOURCES.md
│  └─ templates/       sales-template.xlsx, manpower-template.xlsx, attendance-template.xlsx
├─ scripts/
│  ├─ prepare-data.mjs         raw Kaggle CSV → compact JSON
│  └─ generate-attendance.mjs  seeded synthetic daily attendance
├─ src/
│  ├─ main.jsx, App.jsx
│  ├─ context/DataContext.jsx  loads datasets, holds imports and filters
│  ├─ lib/
│  │  ├─ aggregate.js          groupBy / sum / avg / topN / date bucketing (pure functions)
│  │  ├─ importFile.js + import.worker.js   SheetJS parsing and type inference
│  │  ├─ exportChart.js        html-to-image wrappers
│  │  └─ motion.js             Anime.js presets, reduced-motion check
│  ├─ components/
│  │  ├─ ChartCard.jsx         title, ⚙ settings, export menu, renders the chosen chart type
│  │  ├─ KpiCard.jsx, FilterBar.jsx, Tabs.jsx, ImportWizard.jsx, DataTable.jsx, Heatmap.jsx
│  ├─ dashboards/              Overview.jsx, Sales.jsx, Manpower.jsx, Attendance.jsx, ChartBuilder.jsx
│  └─ styles/                  theme.css, layout.css
├─ data-raw/           (gitignored) downloaded Kaggle CSVs
└─ README.md
```

Each dashboard is mostly a **config list** of chart cards (`{ title, type, metric, groupBy, ... }`) fed to the shared `ChartCard`. Adding a new dashboard later (e.g. Finance, Inventory) means adding one config file, not new chart code.

---

## 6. Milestones

| # | Milestone | Deliverables | Est. |
|---|---|---|---|
| **M0** | Setup | `npm create vite@latest`, install dependencies, ESLint, folder structure, theme CSS, Git repository | 0.5 day |
| **M1** | Data pipeline | Download datasets, `prepare-data.mjs`, `generate-attendance.mjs`, JSON in `public/data`, licences recorded | 1 day |
| **M2** | Shell and core library | Tabs plus hash routing, DataContext, `aggregate.js` with unit tests (Vitest), ChartCard, KpiCard, FilterBar | 2 days |
| **M3** | Dashboards | Sales, Manpower, Attendance, Overview with all charts and filters | 3 days |
| **M4** | Animations | Anime.js presets, loader, count-ups, tab transitions, reduced-motion | 1 day |
| **M5** | Export | PNG/JPG per chart, whole-tab export, CSV/XLSX data export, clipboard | 1 day |
| **M6** | Customisation | Chart settings menu, saved per chart | 1.5 days |
| **M7** | Import | Worker parsing, column mapping, replace dataset, Chart builder tab, IndexedDB, templates | 3 days |
| **M8** | Polish and release | Responsive pass, accessibility (keyboard, contrast, chart `aria-label`s), Lighthouse ≥ 90, README, deploy to static host | 1.5 days |

**Total: about 14–15 working days for one developer.**

---

## 7. Testing and quality

- **Unit (Vitest):** `aggregate.js` (group, sum, date buckets, top N), type inference in import, attendance generator determinism (same seed gives the same output).
- **Component:** ChartCard switches type correctly; import wizard rejects bad files.
- **Manual checklist per release:** every chart exports to PNG and JPG; import of each template round-trips; works in Chrome, Edge, Firefox, Safari; mobile layout; reduced-motion on.
- **Performance:** the largest JSON is under ~1.5 MB gzipped; memoise aggregations with `useMemo`; lazy-load the Chart builder and import worker.

---

## 8. Deployment

- `npm run build` produces `dist/`, a static site.
- Set `base` in `vite.config.js` if hosting under a sub-path (GitHub Pages).
- Netlify or Vercel: connect the repository, build command `npm run build`, publish directory `dist`.
- Add a short "Sandbox: sample data, nothing you upload leaves your browser" note in the footer. This is a selling point for clients.

---

## 9. Risks

| Risk | Mitigation |
|---|---|
| Kaggle dataset licence unclear for commercial demos | Check each page (§3); fall back to the generated data with the same columns |
| Large user files freeze the page | Web Worker parsing, row cap, aggregation memoised |
| `html-to-image` misses fonts or styles in exports | Embed web fonts locally; test exports on each browser |
| SheetJS npm package is outdated | Install from the official SheetJS CDN tarball, pinned version |
| Too much animation feels slow to clients | Keep durations ≤ 600 ms; honour reduced-motion |

---

## 10. Possible later additions (not in v1)

Finance and Inventory dashboards, PDF report export, shareable links that encode filter state, guided product tour for prospects, multi-language support.
