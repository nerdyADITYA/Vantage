// Added for Aditya: end-to-end checks of the main flows in a real browser. Each test starts with empty storage.
import { expect, test } from '@playwright/test'

const bento = (page) => page.locator('.bento')

test('sales dashboard shows takeaways, green/red badges and switches number units', async ({ page }) => {
  await page.goto('/#/sales')
  await expect(page.locator('.notice')).toContainText('files you import never leave this browser')
  await expect(page.locator('.insights li').first()).toContainText('of revenue')
  await expect(page.locator('.delta', { hasText: /^▲ Profit$/ })).toHaveCSS('background-color', 'rgb(21, 128, 61)')
  await expect(page.locator('.huge').first()).toContainText('Cr')
  await page.locator('.settings summary').click()
  await page.getByRole('radio', { name: '₹ M · B' }).click()
  await expect(page.locator('.huge').first()).toContainText('M')
})

test('keyboard on a chart filters the page and View rows lists the records', async ({ page }) => {
  await page.goto('/#/sales')
  const chart = page.locator('[aria-label="Ship mode"] svg.recharts-surface')
  await chart.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page.locator('.pick-chip')).toContainText('Ship mode =')
  await page.getByRole('button', { name: /^View .* rows$/ }).click()
  await expect(page.locator('.drill h2')).toContainText('Rows where Ship mode')
  expect(await page.locator('.drill tbody tr').count()).toBeGreaterThan(0)
  await page.locator('.pick-chip').click()
  await expect(page.locator('.drill')).toHaveCount(0)
})

test('date range narrows the rows', async ({ page }) => {
  await page.goto('/#/sales')
  const head = page.locator('.pagehead p')
  const all = await head.textContent()
  await page.locator('.pagehead select').filter({ has: page.locator('option[value="custom"]') }).selectOption('90')
  await expect(head).not.toHaveText(all)
})

test('a saved view survives a reload, and Reset everything clears it', async ({ page }) => {
  await page.goto('/#/manpower')
  await page.getByRole('button', { name: 'Save as new view' }).click()
  await page.getByLabel('View name').fill('E2E view')
  await page.getByRole('button', { name: 'Save view' }).click()
  await page.reload()
  await expect(page.locator('.viewbar select option', { hasText: 'E2E view' })).toHaveCount(1)
  page.once('dialog', (d) => d.accept())
  await page.locator('.settings summary').click()
  await page.getByRole('menuitem', { name: 'Reset everything…' }).click()
  await page.waitForLoadState('load')
  await expect(page.locator('.viewbar select')).toContainText('No saved views yet')
})

test('importing a CSV builds charts with screen-reader summaries', async ({ page }) => {
  await page.goto('/#/builder')
  await page.locator('#import-file').setInputFiles('test-files/custom-charts-test.csv')
  await expect(page.locator('[aria-label="Columns"]')).toBeVisible()
  await page.getByRole('button', { name: 'Build charts' }).click()
  await expect(bento(page).locator('figure figcaption').first()).toContainText('chart')
})

// Aditya: the extra domain dashboards open from the More menu and load their own data
test('every extra domain opens from the More menu with tiles and takeaways', async ({ page }) => {
  await page.goto('/#/sales')
  for (const [name, heading] of [['Finance', 'Expenses & budget'], ['Inventory', 'Inventory & stock'], ['Marketing', 'Marketing campaigns'],
    ['Customer support', 'Customer support'], ['Healthcare', 'Hospital admissions'], ['Education', 'Student results']]) {
    await page.locator('.more summary').click()
    await page.getByRole('menuitem', { name }).click()
    await expect(page.locator('h1')).toHaveText(heading)
    await expect(page.locator('.insights li').first()).toBeVisible()
    await expect(page.locator('.bento .tile')).toHaveCount(7)
    await expect(page.locator('.bento', { hasText: 'No data for these filters' })).toHaveCount(0)
  }
})
