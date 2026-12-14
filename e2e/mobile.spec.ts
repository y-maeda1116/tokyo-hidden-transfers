// スマホ（Pixel 7 の画面サイズ・タッチ操作）での表示
import { test, expect, waitForMap } from './helpers.ts'

test('スマホ幅ではコンパクト表示になり、手動の切り替えは再読み込みしても残る', async ({
  page,
  pageErrors,
}) => {
  await page.goto('./')
  const app = page.locator('.app')
  await expect(app).toHaveAttribute('data-display', 'compact')
  await waitForMap(page)

  // 横にはみ出さない
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)

  const toggle = page.locator('.display-mode-toggle')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await toggle.tap()
  await expect(app).toHaveAttribute('data-display', 'full')
  await page.reload()
  await expect(app).toHaveAttribute('data-display', 'full')
  await page.locator('.display-mode-toggle').tap()
  await expect(app).toHaveAttribute('data-display', 'compact')
  expect(pageErrors).toEqual([])
})

test('タップで表示パネルと乗換リストを使える', async ({ page, pageErrors }) => {
  await page.goto('./')
  await waitForMap(page)
  await page.getByRole('button', { name: '🎛️ 表示' }).tap()
  const jr = page.locator('#display-panel-content').getByRole('button', { name: 'JR', exact: true })
  await jr.tap()
  await expect(jr).toHaveAttribute('aria-pressed', 'false')

  await page.getByRole('button', { name: '乗換リスト' }).tap()
  const first = page.locator('.transfer-entry-name').first()
  await expect(first).toBeVisible()
  const name = (await first.textContent())?.replace(/^■ /, '')
  await first.tap()
  await expect(page.locator('.maplibregl-popup .tooltip strong')).toHaveText(name ?? '')
  expect(pageErrors).toEqual([])
})
