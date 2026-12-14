import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { MAP_OPTIONS } from '../src/config/mapConfig.ts'

/**
 * 共通の準備
 * - 地図タイル（OpenStreetMap）にはつながない。背景なしで路線だけが描かれる
 * - ページで例外が出たら記録し、テストの最後に空であることを確かめる
 */
export const test = base.extend<{ pageErrors: string[]; blockTiles: void }>({
  // すべてのテストで自動的に効かせる（auto: true）
  blockTiles: [
    async ({ page }, use) => {
      await page.route('https://tile.openstreetmap.org/**', (r) =>
        r.fulfill({ status: 404, body: '' }),
      )
      await use()
    },
    { auto: true },
  ],
  pageErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await use(errors)
    expect(errors, 'ページで例外が出ていない').toEqual([])
  },
})
export { expect }

export const mapCanvas = (page: Page): Locator => page.locator('canvas.maplibregl-canvas')

/** 地図の読み込みが終わり、描画が落ち着くまで待つ */
export async function waitForMap(page: Page): Promise<void> {
  await expect(mapCanvas(page)).toBeVisible()
  // 路線が描かれるまで（色の付いた点が一定数を超えるまで）待つ
  await expect.poll(() => coloredPixels(page), { timeout: 15_000 }).toBeGreaterThan(5_000)
}

/**
 * 地図のキャンバスで「白・透明でない点」の数を数える。
 * 地図タイルを止めているので、色が付くのは路線・駅・乗換・バスだけ。
 */
export async function coloredPixels(page: Page): Promise<number> {
  const png = await mapCanvas(page).screenshot({ animations: 'disabled' })
  return page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
    const bmp = await createImageBitmap(blob)
    const c = new OffscreenCanvas(bmp.width, bmp.height)
    const ctx = c.getContext('2d')!
    ctx.drawImage(bmp, 0, 0)
    const { data } = ctx.getImageData(0, 0, bmp.width, bmp.height)
    let n = 0
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = [data[i]!, data[i + 1]!, data[i + 2]!, data[i + 3]!]
      if (a > 0 && Math.max(r, g, b) - Math.min(r, g, b) > 40) n++
    }
    return n
  }, png.toString('base64'))
}

/**
 * 経度・緯度を、初期表示（MAP_OPTIONS の中心・ズーム）の地図上の画面座標に直す。
 * MapLibre は 512px のタイルを基準にした Web メルカトル。
 */
export async function project(page: Page, lon: number, lat: number): Promise<{ x: number; y: number }> {
  const box = await mapCanvas(page).boundingBox()
  if (!box) throw new Error('地図が見えない')
  const world = 512 * 2 ** MAP_OPTIONS.zoom
  const mx = (l: number) => ((l + 180) / 360) * world
  const my = (φ: number) =>
    ((1 - Math.log(Math.tan(Math.PI / 4 + (φ * Math.PI) / 360)) / Math.PI) / 2) * world
  const [clon, clat] = MAP_OPTIONS.center
  return {
    x: box.x + box.width / 2 + (mx(lon) - mx(clon)),
    y: box.y + box.height / 2 + (my(lat) - my(clat)),
  }
}
