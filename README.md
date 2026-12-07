<!-- Added for Aditya: how to run, use and rebuild the data for Vantage. -->
# Vantage

An interactive business dashboard sandbox for showing clients. It has Sales, Manpower and Attendance dashboards, six more domain dashboards (Finance, Inventory, Marketing, Customer support, Healthcare and Education, under **More** in the top bar) and a Chart builder. It runs entirely in the browser with no backend: imported files never leave the visitor's machine.

Built with React + Vite, Recharts and Anime.js.

## Run it

Needs Node.js 20 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser tests (Playwright) on their own dev server, port 5199. First run `npx playwright install chromium`, or set `PW_CHANNEL=msedge` (or `chrome`) to use a browser you already have |
| `npm run data` | Rebuild `public/data/*.json` from `data-raw/` (see [Data](#data)) |

The built `dist/` folder is plain static files with relative paths, so it can be hosted anywhere (GitHub Pages, Netlify, a shared drive, a USB stick behind any static server).

## What visitors can do

- **Read the takeaways** in the box above each dashboard's tiles: a few plain sentences (leading region, growth, loss-making categories, attrition hot spots, punctuality, top absence reason) worked out from the same numbers as the tiles, so they follow every filter.
- **Filter** each dashboard with the dropdowns in its header, or **click a bar, slice or point** in a chart to filter the page to it. A "Filtered: …" chip in the view bar clears it, and **View N rows** next to it lists the records behind that click (export them as CSV from there). Sales and Attendance also have a **date range**: last 30 days, 90 days or 12 months (counted back from the last date in the data) or a custom from/to.
- **Profit or loss at a glance:** on Sales, growth and profit badges are green when the figure rose or is a profit and red when it fell or is a loss, always with ▲/▼ so the colour isn't the only signal.
- **Change a chart** with the dropdowns under its title, which read as a sentence: the metric, what to group **by**, and a second metric to compare with (**vs**). The sliders button holds the rest: title, chart type (bar, rows, line, area, donut), aggregation, top N, sort order, colours, labels and grid. In the Chart builder, date columns can be grouped by day, week, month, quarter or year. Settings are remembered per chart in this browser; **Reset** restores the default.
- **Export** with the download button on any tile: PNG or JPG (2× resolution), copy image to the clipboard, the numbers behind it as CSV/XLSX, or **View as table** to read them on screen.
- **Export & share** in the view bar: download the whole page as an image, print or save it as PDF, or download the current view as a `.json` file and load it in another browser.
- **Brand it for a client** with **Client** in the top bar: client name, logo (PNG, JPG, WebP or SVG under 300 KB) and accent colour. It shows in the top bar, page images and printouts.
- **Trends:** Attendance compares the period rate and late arrivals with the previous month; Manpower compares a filtered attrition rate with the company-wide rate (the HR data is a single snapshot, so there is no earlier period).
- **Arrange the layout** with **Edit layout** under each tab's filters: drag tiles to reorder them (or use the ← → buttons, which also work on phones and from the keyboard), set each tile to 1, 2 or full width, and hide tiles. Hidden tiles appear as **＋ name** in the tray at the top. **Reset layout** restores the original arrangement.
- **Save views** with **Save as new view**. A view holds the tab's layout, every chart's settings and, if the tab shows imported data, that data too. Pick it from the view menu to restore it; **Save** updates it and **Delete** removes it. Each tab has its own views. Filters are not saved.
- **Switch light/dark mode** in the top bar.
- **Settings** in the top bar:
  - **Numbers:** Indian units (₹2.47 Cr, 12,34,567) or international (₹24.70 M, 1,234,567), for every tile, chart, table and takeaway.
  - **Download backup / Restore from backup:** one `.json` file with all imported data, saved views, layouts, chart settings and branding. Restoring replaces what's in this browser.
  - **Reset everything…:** after a confirmation it clears every imported file, saved view, layout, chart setting and client branding from this browser and reloads. The light/dark choice is kept. Download a backup first if you may want them back.
- **Import spreadsheets** (.xlsx, .xls or .csv, up to 20 MB and 200,000 rows each) in the Chart builder. Pick several at once to use them one by one or as **All files combined**. Column choices are remembered: the next file with the same column names comes pre-filled. Then either:
  - build their own charts from it, or
  - replace a dashboard's data by matching its columns. Download a template from the Templates tile to see the expected columns.

Keyboard and screen readers: every chart carries a one-sentence text version of its values; Tab to a chart, move between values with the arrow keys and press Enter to filter the page, as a click would.

Imports and saved views are stored in the browser's IndexedDB, and layouts and chart settings in its local storage, so they stay in that browser only. **Restore sample data** in the Chart builder removes the imports but keeps saved views.

### Test files

`test-files/` holds sample files for trying the import by hand: `sales-test.xlsx` (two sheets), `manpower-test.csv`, `attendance-test.xlsx` and `custom-charts-test.csv`. The first three use the template column names, so replacing a dashboard's data matches every column automatically; the last is for **My own charts**. `indian-dates-test.csv` mixes date spellings (05/10/2026, 13-10-2026, 21.10.2026, 15-Nov-2026, Dec 9 2026 …) and amounts like ₹1,25,000; charted by month it should total ₹3,81,750 for October.

Typed dates are read day-first (DD/MM/YYYY), as Indian files write them. Month-first is used only when the day-first reading is impossible (10/13/2026). Numbers may include ₹ or Rs., Indian or Western digit grouping, and a % sign.

## Data

The app reads the JSON files in `public/data/`, already generated and committed with the project. You only need `npm run data` to rebuild them. The four core datasets load with the app; each extra domain's file loads the first time its dashboard (or its import template) is opened.

| Dashboard | Dataset | Kind |
|---|---|---|
| Manpower | IBM HR Analytics Employee Attrition & Performance (1,470 employees) | Real (fictional employees made by IBM data scientists) |
| Attendance – absence charts | Absenteeism at Work, UCI Machine Learning Repository (740 records, CC BY 4.0) | Real |
| Attendance – daily log | Generated: one row per department per working day, Jun–Nov 2026, sized to the IBM headcount | Synthetic |
| Sales | Generated in the Kaggle "Sample Superstore" columns (2014–2017), across the 36 Indian states and union territories in North, South, East and West zones | Synthetic |
| Finance | Generated expense ledger: budget vs actual per month for six departments and seven cost categories, with April pay rises and March capital spending | Synthetic |
| Inventory | Generated stock snapshot (30 Nov 2026): 30 products in six warehouses, with reorder levels, demand, lead times and suppliers | Synthetic |
| Marketing | Generated weekly campaign results for six channels in four regions, with a Diwali peak: spend, impressions, clicks, leads, conversions, revenue | Synthetic |
| Customer support | Generated log of 4,500 tickets: channel, category, priority, team, response and resolution times, SLA breaches, satisfaction scores | Synthetic |
| Healthcare | Generated 3,600 hospital admissions across eight departments: stay length, bill, payer, age band, 30-day readmissions, monsoon peak | Synthetic |
| Education | Generated results for about 1,250 students on six programmes and four campuses over four terms: attendance, scores, pass/fail, fees | Synthetic |

The extra domains (Jan 2025 – Nov 2026 unless noted) are generated by `scripts/domains.mjs` and drawn from their configuration in `src/dashboards/domains.js`. Each has its own filters, a hero tile with its trend, summary tiles, customisable charts, written takeaways and an import template, so people can load their own finance, stock, campaign, ticket, hospital or student data.

All amounts are shown in rupees (₹, Indian digit grouping, lakh and crore). Source amounts are in dollars, so the data script scales them: sales and profit ×85 (total revenue ≈ ₹21 Cr) and monthly salaries ×12 (≈ ₹12K–₹2.4 L), keeping them at realistic Indian levels. Change `SALES_TO_INR` / `SALARY_TO_INR` in `scripts/prepare-data.mjs` to adjust.

Synthetic data is generated from fixed seeds, so every rebuild gives the same numbers. The app labels synthetic data as "Sample data" and lists every source in a highlighted banner at the top of the page.

To rebuild, put the raw files in `data-raw/` (this folder is git-ignored) and run `npm run data`:

| File | Where to get it |
|---|---|
| `data-raw/ibm-hr-attrition.csv` | https://raw.githubusercontent.com/IBM/employee-attrition-aif360/master/data/emp_attrition.csv |
| `data-raw/absenteeism/Absenteeism_at_work.csv` | Unzip https://archive.ics.uci.edu/static/public/445/absenteeism+at+work.zip into `data-raw/absenteeism/` |
| `data-raw/superstore.csv` *(optional)* | The Kaggle "Sample - Superstore" CSV. If present it replaces the generated sales data. Check its licence before showing it publicly. |

## Project layout

```
scripts/prepare-data.mjs   raw files → public/data/*.json
scripts/domains.mjs        seeded sample data for the extra domains
public/data/               the bundled datasets
src/App.jsx                top bar, tabs (#/sales, #/manpower, #/attendance, #/builder), theme
src/store.jsx              data loading, imports (IndexedDB), colour palettes
src/dashboards/            one file per tab (each loads on first visit); Domain.jsx + domains.js draw the six extra domains
src/components/            Tile (export menu, table view), ChartTile (customise panel), Layout (layout editing, saved views, export & share), Brand (client branding), filters, icons
src/lib/                   aggregation, formatting (Indian / international units), insights, file import/export, workbook parsing (run by the import worker), view and backup files, animations
e2e/                       Playwright browser tests
src/styles.css             Plum Bento theme tokens for light and dark
test-files/                sample files for testing the import by hand
DEVELOPMENT_PLAN.md        the full plan and design spec (§4.7)
```
