<!-- Added for Aditya: how to run, use and rebuild the data for Vantage. -->
# Vantage

An interactive business dashboard sandbox for showing clients. It has Sales, Manpower and Attendance dashboards and a Chart builder. It runs entirely in the browser with no backend: imported files never leave the visitor's machine.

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
| `npm run data` | Rebuild `public/data/*.json` from `data-raw/` (see [Data](#data)) |

The built `dist/` folder is plain static files with relative paths, so it can be hosted anywhere (GitHub Pages, Netlify, a shared drive, a USB stick behind any static server).

## What visitors can do

- **Filter** each dashboard with the dropdowns in its header, or **click a bar, slice or point** in a chart to filter the page to it. A "Filtered: …" chip in the view bar clears it.
- **Change a chart** with the dropdowns under its title, which read as a sentence: the metric, what to group **by**, and a second metric to compare with (**vs**). The sliders button holds the rest: title, chart type (bar, rows, line, area, donut), aggregation, top N, sort order, colours, labels and grid. In the Chart builder, date columns can be grouped by day, week, month, quarter or year. Settings are remembered per chart in this browser; **Reset** restores the default.
- **Export** with the download button on any tile: PNG or JPG (2× resolution), copy image to the clipboard, the numbers behind it as CSV/XLSX, or **View as table** to read them on screen.
- **Export & share** in the view bar: download the whole page as an image, print or save it as PDF, or download the current view as a `.json` file and load it in another browser.
- **Brand it for a client** with **Client** in the top bar: client name, logo (PNG, JPG, WebP or SVG under 300 KB) and accent colour. It shows in the top bar, page images and printouts.
- **Trends:** Attendance compares the period rate and late arrivals with the previous month; Manpower compares a filtered attrition rate with the company-wide rate (the HR data is a single snapshot, so there is no earlier period).
- **Arrange the layout** with **Edit layout** under each tab's filters: drag tiles to reorder them (or use the ← → buttons, which also work on phones and from the keyboard), set each tile to 1, 2 or full width, and hide tiles. Hidden tiles appear as **＋ name** in the tray at the top. **Reset layout** restores the original arrangement.
- **Save views** with **Save as new view**. A view holds the tab's layout, every chart's settings and, if the tab shows imported data, that data too. Pick it from the view menu to restore it; **Save** updates it and **Delete** removes it. Each tab has its own views. Filters are not saved.
- **Switch light/dark mode** in the top bar.
- **Start over** with **Reset** in the top bar: after a confirmation it clears every imported file, saved view, layout, chart setting and client branding from this browser and reloads. The light/dark choice is kept.
- **Import a spreadsheet** (.xlsx, .xls or .csv, up to 20 MB and 200,000 rows) in the Chart builder, then either:
  - build their own charts from it, or
  - replace a dashboard's data by matching its columns. Download a template from the Templates tile to see the expected columns.

Imports and saved views are stored in the browser's IndexedDB, and layouts and chart settings in its local storage, so they stay in that browser only. **Restore sample data** in the Chart builder removes the imports but keeps saved views.

### Test files

`test-files/` holds sample files for trying the import by hand: `sales-test.xlsx` (two sheets), `manpower-test.csv`, `attendance-test.xlsx` and `custom-charts-test.csv`. The first three use the template column names, so replacing a dashboard's data matches every column automatically; the last is for **My own charts**. `indian-dates-test.csv` mixes date spellings (05/10/2026, 13-10-2026, 21.10.2026, 15-Nov-2026, Dec 9 2026 …) and amounts like ₹1,25,000; charted by month it should total ₹3,81,750 for October.

Typed dates are read day-first (DD/MM/YYYY), as Indian files write them. Month-first is used only when the day-first reading is impossible (10/13/2026). Numbers may include ₹ or Rs., Indian or Western digit grouping, and a % sign.

## Data

The app reads four JSON files in `public/data/`, already generated and committed with the project. You only need `npm run data` to rebuild them.

| Dashboard | Dataset | Kind |
|---|---|---|
| Manpower | IBM HR Analytics Employee Attrition & Performance (1,470 employees) | Real (fictional employees made by IBM data scientists) |
| Attendance – absence charts | Absenteeism at Work, UCI Machine Learning Repository (740 records, CC BY 4.0) | Real |
| Attendance – daily log | Generated: one row per department per working day, Jun–Nov 2026, sized to the IBM headcount | Synthetic |
| Sales | Generated in the Kaggle "Sample Superstore" columns (2014–2017), across the 36 Indian states and union territories in North, South, East and West zones | Synthetic |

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
public/data/               the bundled datasets
src/App.jsx                top bar, tabs (#/sales, #/manpower, #/attendance, #/builder), theme
src/store.jsx              data loading, imports (IndexedDB), colour palettes
src/dashboards/            one file per tab (each loads on first visit)
src/components/            Tile (export menu, table view), ChartTile (customise panel), Layout (layout editing, saved views, export & share), Brand (client branding), filters, icons
src/lib/                   aggregation, formatting, file import/export, workbook parsing (run by the import worker), view files, animations
src/styles.css             Plum Bento theme tokens for light and dark
test-files/                sample files for testing the import by hand
DEVELOPMENT_PLAN.md        the full plan and design spec (§4.7)
```
