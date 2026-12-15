// scripts/build-track-shapes.ts
// OSM route relation の線路から路線の形を作り、src/data/tracks/*.ts に書き出す（© OSM contributors, ODbL）。
// 駅と駅を直線で結ぶと、環状の路線（山手線・大江戸線）の形が崩れるため、実際の線路の形で描く。
//   npm run build:track-shapes
import { writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { simplifyShape } from '../src/data/bus/gtfs/simplifyShape.ts'
import { queryOverpass } from './rail-coords/overpassClient.ts'
import {
  buildTrackQuery,
  chainWays,
  extractTrackWays,
  roundPosition,
} from './rail-coords/trackShape.ts'

/** 線路の形を使う路線。relation は路線ファイル冒頭のコメントと同じもの。 */
const TRACKS = [
  {
    lineId: 'yamanote',
    exportName: 'yamanoteTrack',
    // 品川→品川の 1 周（外回り）
    relationId: 1972920,
  },
  {
    lineId: 'oedo',
    exportName: 'oedoTrack',
    // 光が丘→都庁前。都庁前→新宿西口→…→新宿→都庁前の「6」の字の輪まで 1 本でつながる
    relationId: 3355612,
  },
] as const

/** 間引きの許容誤差（度）。0.00003 度 ≒ 3m */
const TOLERANCE_DEG = 0.00003

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/tracks')

async function main(): Promise<void> {
  for (const t of TRACKS) {
    const response = await queryOverpass(buildTrackQuery(t.relationId))
    const ways = extractTrackWays(response.elements, t.relationId)
    const segments = chainWays(ways).map((seg) => simplifyShape(seg, TOLERANCE_DEG).map(roundPosition))
    if (segments.length === 0) throw new Error(`${t.lineId}: 線路の形が取れなかった`)
    const points = segments.reduce((n, s) => n + s.length, 0)
    const body = [
      '// このファイルは scripts/build-track-shapes.ts で生成する（手で直さない）。',
      `// OpenStreetMap の route relation (id=${t.relationId}) の線路から作った ${t.lineId} の形（[lon, lat]）。`,
      '// © OpenStreetMap contributors (ODbL)。',
      '',
      `export const ${t.exportName}: [number, number][][] = ${JSON.stringify(segments)}`,
      '',
    ].join('\n')
    await writeFile(resolve(OUT_DIR, `${t.exportName}.ts`), body)
    console.log(`${t.lineId}: ${ways.length} way → 折れ線 ${segments.length} 本・${points} 点`)
  }
}

await main()
