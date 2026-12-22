// プロパティベーステスト（fast-check）。
// 性質は、別途の検証で確かめたもの。境界（徒歩連絡なしの駅どうし、徒歩時間の同値、同名駅どうしの徒歩連絡、
// 公式 1 路線の徒歩先）は生成器に混ぜている。
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Line, Station, Transfer } from '../domain/types.ts'
import {
  buildTransferList,
  compareEntries,
  type TransferEntry,
  type UnofficialTransfer,
} from './transferList.ts'

const RUNS = { numRuns: 300 }
const sign = (n: number) => (n < 0 ? -1 : n > 0 ? 1 : 0)
const neg = (n: number) => (n === 0 ? 0 : -n)

// ---------- compareEntries ----------

const NAMES = ['新宿', '渋谷', '代官山', '浅草', '蔵前', 'A', 'B', 'ア', 'あ']
const walkMinutes = fc.oneof(
  fc.constantFrom(1, 2, 5, 10),
  fc.integer({ min: 1, max: 30 }),
)
const unofficialArb: fc.Arbitrary<UnofficialTransfer> = walkMinutes.map((w) => ({
  toStationName: 'x',
  toStationId: 'x',
  toLines: [],
  walkMinutes: w,
}))
// 徒歩連絡なし（空配列）を高めの重みで混ぜる
const unofficialsArb = fc.oneof(
  { weight: 2, arbitrary: fc.constant<UnofficialTransfer[]>([]) },
  { weight: 3, arbitrary: fc.array(unofficialArb, { minLength: 1, maxLength: 3 }) },
)
const entryArb = (name: fc.Arbitrary<string>): fc.Arbitrary<TransferEntry> =>
  fc.record({
    stationName: name,
    stationIds: fc.constant<string[]>([]),
    officialLines: fc.constant([]),
    unofficial: unofficialsArb,
  })
const anyEntry = entryArb(fc.oneof(fc.constantFrom(...NAMES), fc.string({ maxLength: 3 })))
const minWalk = (e: TransferEntry) =>
  e.unofficial.length === 0 ? Infinity : Math.min(...e.unofficial.map((u) => u.walkMinutes))

describe('compareEntries (walk) の性質', () => {
  it('反射: 同じエントリとの比較は 0', () => {
    fc.assert(
      fc.property(anyEntry, (a) => {
        expect(compareEntries(a, a, 'walk')).toBe(0)
      }),
      RUNS,
    )
  })

  it('反対称: 入れ替えると符号が逆（NaN を返さない）', () => {
    fc.assert(
      fc.property(anyEntry, anyEntry, (a, b) => {
        const ab = compareEntries(a, b, 'walk')
        const ba = compareEntries(b, a, 'walk')
        expect(Number.isNaN(ab)).toBe(false)
        expect(Number.isNaN(ba)).toBe(false)
        expect(sign(ab)).toBe(neg(sign(ba)))
      }),
      RUNS,
    )
  })

  it('推移: a<=b かつ b<=c なら a<=c', () => {
    fc.assert(
      fc.property(anyEntry, anyEntry, anyEntry, (a, b, c) => {
        const ab = compareEntries(a, b, 'walk')
        const bc = compareEntries(b, c, 'walk')
        const ac = compareEntries(a, c, 'walk')
        if (ab <= 0 && bc <= 0) expect(ac).toBeLessThanOrEqual(0)
        if (ab < 0 && bc <= 0) expect(ac).toBeLessThan(0)
        if (ab <= 0 && bc < 0) expect(ac).toBeLessThan(0)
      }),
      { numRuns: 1000 },
    )
  })

  it('徒歩連絡の無いエントリは、ある相手より後', () => {
    fc.assert(
      fc.property(
        anyEntry.map((e) => ({ ...e, unofficial: [] as UnofficialTransfer[] })),
        anyEntry.filter((e) => e.unofficial.length > 0),
        (none, some) => {
          expect(compareEntries(none, some, 'walk')).toBeGreaterThan(0)
          expect(compareEntries(some, none, 'walk')).toBeLessThan(0)
        },
      ),
      RUNS,
    )
  })

  it('最小徒歩時間が同じ（どちらも無い場合を含む）なら駅名順', () => {
    fc.assert(
      fc.property(anyEntry, anyEntry, (a, b) => {
        fc.pre(minWalk(a) === minWalk(b))
        expect(sign(compareEntries(a, b, 'walk'))).toBe(
          sign(a.stationName.localeCompare(b.stationName, 'ja')),
        )
      }),
      { numRuns: 1000 },
    )
  })

  it('最小徒歩時間が違えば、短いほうが先', () => {
    fc.assert(
      fc.property(anyEntry, anyEntry, (a, b) => {
        fc.pre(minWalk(a) !== minWalk(b))
        expect(sign(compareEntries(a, b, 'walk'))).toBe(minWalk(a) < minWalk(b) ? -1 : 1)
      }),
      RUNS,
    )
  })

  it('並べ替えの結果が入力の並びに依存しない（駅名が重ならない入力）', () => {
    const entries = fc.uniqueArray(entryArb(fc.string({ minLength: 1, maxLength: 3 })), {
      selector: (e) => e.stationName,
      maxLength: 12,
    })
    fc.assert(
      fc.property(
        entries.chain((es) => fc.tuple(fc.constant(es), fc.shuffledSubarray(es, { minLength: es.length }))),
        ([es, shuffled]) => {
          const s1 = [...es].sort((a, b) => compareEntries(a, b, 'walk'))
          const s2 = [...shuffled].sort((a, b) => compareEntries(a, b, 'walk'))
          expect(s2.map((e) => e.stationName)).toEqual(s1.map((e) => e.stationName))
        },
      ),
      { numRuns: 500 },
    )
  })

  it('name キーは駅名順（反対称）', () => {
    fc.assert(
      fc.property(anyEntry, anyEntry, (a, b) => {
        expect(sign(compareEntries(a, b, 'name'))).toBe(neg(sign(compareEntries(b, a, 'name'))))
      }),
      RUNS,
    )
  })
})

// ---------- buildTransferList ----------

const STATION_NAMES = ['新宿', '渋谷', '代官山', '浅草', '蔵前']
interface World {
  lines: Line[]
  transfers: Transfer[]
  stationsById: Map<string, Station>
}
const worldArb: fc.Arbitrary<World> = fc
  .record({
    // 駅ごとに（駅名, 路線）。同名駅（別路線・同一路線）と公式 1 路線の駅が出やすい小さな集合
    specs: fc.array(
      fc.record({
        name: fc.constantFrom(...STATION_NAMES),
        line: fc.integer({ min: 0, max: 2 }),
      }),
      { minLength: 1, maxLength: 8 },
    ),
    transferSeeds: fc.array(
      fc.record({
        from: fc.nat({ max: 7 }),
        to: fc.nat({ max: 7 }),
        walk: walkMinutes,
      }),
      { maxLength: 6 },
    ),
  })
  .map(({ specs, transferSeeds }) => {
    const stations: Station[] = specs.map((s, i) => ({
      id: `s${i}`,
      name: s.name,
      lineId: `l${s.line}`,
      lon: 139 + i / 100,
      lat: 35,
    }))
    const lines: Line[] = [0, 1, 2]
      .map((n) => ({
        id: `l${n}`,
        name: `路線${n}`,
        color: '#000000',
        category: 'other' as const,
        stations: stations.filter((s) => s.lineId === `l${n}`),
      }))
      .filter((l) => l.stations.length > 0)
    const transfers: Transfer[] = transferSeeds.map((t, i) => ({
      id: `t${i}`,
      fromStationId: stations[t.from % stations.length]!.id,
      toStationId: stations[t.to % stations.length]!.id,
      walkMinutes: t.walk,
    }))
    return { lines, transfers, stationsById: new Map(stations.map((s) => [s.id, s])) }
  })

describe('buildTransferList の性質', () => {
  it('載るエントリは「公式 2 路線以上 または 非公式 1 件以上」で、駅名は重複せず駅名順', () => {
    fc.assert(
      fc.property(worldArb, (w) => {
        const entries = buildTransferList(w.lines, w.transfers, w.stationsById)
        for (const e of entries) {
          expect(e.officialLines.length >= 2 || e.unofficial.length >= 1).toBe(true)
        }
        const names = entries.map((e) => e.stationName)
        expect(new Set(names).size).toBe(names.length)
        for (let i = 1; i < names.length; i++) {
          expect(names[i - 1]!.localeCompare(names[i]!, 'ja')).toBeLessThanOrEqual(0)
        }
      }),
      RUNS,
    )
  })

  it('どの徒歩連絡も両端の駅のエントリに載り、同名どうしは 1 行だけ（差分テスト）', () => {
    fc.assert(
      fc.property(worldArb, (w) => {
        const entries = buildTransferList(w.lines, w.transfers, w.stationsById)
        const byName = new Map(entries.map((e) => [e.stationName, e]))
        const nameOf = (id: string) => w.stationsById.get(id)!.name
        // モデル: 駅名 g のエントリの非公式 = from が g のもの + (to が g で from が別名のもの)
        const names = new Set(w.lines.flatMap((l) => l.stations.map((s) => s.name)))
        for (const g of names) {
          const expected = w.transfers
            .filter(
              (t) =>
                nameOf(t.fromStationId) === g ||
                (nameOf(t.toStationId) === g && nameOf(t.fromStationId) !== g),
            )
            .map((t) => (nameOf(t.fromStationId) === g ? t.toStationId : t.fromStationId))
          const entry = byName.get(g)
          if (expected.length > 0) {
            expect(entry, `駅 ${g} が一覧に無い`).toBeDefined()
            expect(entry!.unofficial.map((u) => u.toStationId).sort()).toEqual([...expected].sort())
          }
          if (entry) {
            const officialCount = entry.officialLines.length
            expect(officialCount >= 2 || expected.length >= 1).toBe(true)
            expect(entry.unofficial.length).toBe(expected.length)
          }
        }
      }),
      { numRuns: 500 },
    )
  })

  it('公式 1 路線の徒歩先（to 駅）も一覧に載る', () => {
    const lines: Line[] = [
      { id: 'a', name: 'A線', color: '#000000', category: 'other', stations: [] },
    ]
    const from: Station = { id: 's1', name: '渋谷', lineId: 'a', lon: 139, lat: 35 }
    const to: Station = { id: 's2', name: '代官山', lineId: 'a', lon: 139.1, lat: 35 }
    lines[0]!.stations = [from, to]
    const entries = buildTransferList(
      lines,
      [{ id: 't', fromStationId: 's1', toStationId: 's2', walkMinutes: 5 }],
      new Map([from, to].map((s) => [s.id, s])),
    )
    expect(entries.map((e) => e.stationName)).toContain('代官山')
  })
})
