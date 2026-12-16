import { test, expect, mapCanvas, waitForMap, coloredPixels, project } from './helpers.ts'
import { allTransfers, stationsById } from '../src/data/index.ts'
import { MAP_OPTIONS } from '../src/config/mapConfig.ts'

const stations = [...stationsById.values()]
const transferStationIds = new Set(allTransfers.flatMap((t) => [t.fromStationId, t.toStationId]))
// 緯度経度のおおまかな距離（m）
const meters = (a: { lon: number; lat: number }, b: { lon: number; lat: number }) =>
  Math.hypot((a.lon - b.lon) * 90_000, (a.lat - b.lat) * 111_000)

/**
 * ホバーを試す駅: 初期表示の中心から 1.5km 以内で、乗換（点線）に関わらず、
 * ほかの駅から 400m 以上離れている駅（ツールチップが重ならない）
 */
const [cx, cy] = MAP_OPTIONS.center
const lonelyStation = stations.find(
  (s) =>
    meters(s, { lon: cx, lat: cy }) < 1500 &&
    !transferStationIds.has(s.id) &&
    stations.every((o) => o === s || meters(s, o) > 400),
)

test('地図に路線・駅が描かれる（WebGL）', async ({ page, pageErrors }) => {
  await page.goto('./')
  await waitForMap(page)
  expect(pageErrors).toEqual([])
})

test('WebGL2 が使えなくてもアプリは落ちず、案内が出て乗換リストを使える', async ({ page, pageErrors }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest)
    } as typeof orig
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('WebGL2')
  await expect(page.getByRole('main')).toBeVisible()
  await page.getByRole('button', { name: '乗換リスト' }).click()
  await expect(page.getByRole('main')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('駅にホバーすると、駅名と路線名のツールチップが出て、離れると消える', async ({ page }) => {
  await page.goto('./')
  await waitForMap(page)
  if (!lonelyStation) throw new Error('条件に合う駅がない')
  const p = await project(page, lonelyStation.lon, lonelyStation.lat)
  await page.mouse.move(p.x, p.y)
  const popup = page.locator('.maplibregl-popup .tooltip')
  await expect(popup.locator('strong')).toHaveText(lonelyStation.name)
  await expect(popup.locator('.tooltip-line')).not.toBeEmpty()
  await expect(mapCanvas(page)).toHaveCSS('cursor', 'pointer')
  await page.mouse.move(p.x + 150, p.y + 150)
  await expect(popup).toHaveCount(0)
})

/** ホバーを試す乗換: 中心から 2km 以内で、2 駅が 250m 以上離れていて、中点の近く 150m に駅がない */
const lonelyTransfer = allTransfers
  .map((t) => ({ t, from: stationsById.get(t.fromStationId)!, to: stationsById.get(t.toStationId)! }))
  .map((x) => ({ ...x, mid: { lon: (x.from.lon + x.to.lon) / 2, lat: (x.from.lat + x.to.lat) / 2 } }))
  .find(
    (x) =>
      meters(x.mid, { lon: cx, lat: cy }) < 2000 &&
      meters(x.from, x.to) > 250 &&
      stations.every((s) => meters(s, x.mid) > 150),
  )

test('乗換の点線にホバーすると、乗換元と乗換先の駅のツールチップが出る', async ({ page }) => {
  if (!lonelyTransfer) throw new Error('条件に合う乗換がない')
  await page.goto('./')
  await waitForMap(page)
  const p = await project(page, lonelyTransfer.mid.lon, lonelyTransfer.mid.lat)
  await page.mouse.move(p.x, p.y)
  const names = page.locator('.maplibregl-popup .tooltip strong')
  await expect(names).toHaveText([lonelyTransfer.from.name, lonelyTransfer.to.name])
})

test('駅名に HTML が入っていても、ツールチップには文字のまま出る', async ({ page }) => {
  if (!lonelyStation) throw new Error('条件に合う駅がない')
  const injected = `<img src=x onerror="window.__xss=1">${lonelyStation.name}`
  // ビルドした JS の中の駅名を、HTML を含む名前に差し替えて配信する
  await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
    const res = await route.fetch()
    // 圧縮後の JS では name:`駅名` の形（引用符はバッククォートやダブルクォート）
    const original = await res.text()
    const body = original.replace(
      new RegExp(`name:([\`"'])${lonelyStation.name}\\1`, 'g'),
      `name:${JSON.stringify(injected)}`,
    )
    expect(body, '駅名を差し替えられた').not.toBe(original)
    await route.fulfill({ response: res, body })
  })
  await page.goto('./')
  await waitForMap(page)
  const p = await project(page, lonelyStation.lon, lonelyStation.lat)
  await page.mouse.move(p.x, p.y)
  const popup = page.locator('.maplibregl-popup .tooltip')
  await expect(popup.locator('strong')).toHaveText(injected)
  await expect(popup.locator('img')).toHaveCount(0)
  expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined()
})

test('表示パネルで事業者・地図要素を切り替えると、地図の表示が変わる', async ({ page }) => {
  if (!lonelyStation) throw new Error('条件に合う駅がない')
  await page.goto('./')
  await waitForMap(page)
  const all = await coloredPixels(page)

  await page.getByRole('button', { name: '🎛️ 表示' }).click()
  const chip = (name: string) =>
    page.locator('#display-panel-content').getByRole('button', { name, exact: true })

  // 事業者: すべて消すと、路線はほぼ描かれない。戻すと元どおり
  const categories = ['JR', '東京メトロ', '都営', '私鉄', 'その他']
  for (const c of categories) {
    await chip(c).click()
    await expect(chip(c)).toHaveAttribute('aria-pressed', 'false')
  }
  await expect.poll(() => coloredPixels(page)).toBeLessThan(all * 0.5)
  for (const c of categories) await chip(c).click()
  await expect.poll(() => coloredPixels(page)).toBeGreaterThan(all * 0.95)

  // 地図要素: 都バスを消すと描かれる量が減る
  await chip('都バス').click()
  await expect.poll(() => coloredPixels(page)).toBeLessThan(all * 0.98)
  await chip('都バス').click()

  // 地図要素: 駅を消すと、駅にホバーしてもツールチップが出ない
  await chip('駅').click()
  await expect(chip('駅')).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: '🎛️ 表示' }).click()
  const p = await project(page, lonelyStation.lon, lonelyStation.lat)
  await page.mouse.move(p.x, p.y)
  await page.waitForTimeout(300)
  await expect(page.locator('.maplibregl-popup')).toHaveCount(0)
})

test('乗換リストで駅を押すと、地図に戻ってその駅のツールチップが出る', async ({ page }) => {
  await page.goto('./')
  await waitForMap(page)
  await page.getByRole('button', { name: '乗換リスト' }).click()
  await page.getByRole('searchbox', { name: '駅名検索' }).fill('蔵前')
  const entry = page.locator('.transfer-entry-name').first()
  await expect(entry).toHaveText('■ 蔵前')
  await page.getByRole('searchbox', { name: '駅名検索' }).fill('存在しない駅')
  await expect(page.getByText('該当する駅が見つかりません')).toBeVisible()
  await page.getByRole('searchbox', { name: '駅名検索' }).fill('蔵前')
  await entry.click()
  await expect(page.getByRole('button', { name: '地図' })).toHaveClass(/active/)
  await expect(page.locator('.maplibregl-popup .tooltip strong')).toHaveText('蔵前')
})
