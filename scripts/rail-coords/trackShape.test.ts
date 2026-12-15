import { describe, expect, it } from 'vitest'
import { chainWays, extractTrackWays, roundPosition, type TrackWay } from './trackShape.ts'

/** ノード id n の座標を (n, n) とする way を作る */
const way = (...nodes: number[]): TrackWay => ({
  nodes,
  geometry: nodes.map((n) => ({ lon: n, lat: n })),
})
const coords = (...nodes: number[]) => nodes.map((n) => [n, n])

describe('chainWays', () => {
  it('向きがそろった way をつなぐ（つなぎ目の点は 1 つにする）', () => {
    expect(chainWays([way(1, 2, 3), way(3, 4), way(4, 5)])).toEqual([coords(1, 2, 3, 4, 5)])
  })

  it('逆向きの way は反転してつなぐ', () => {
    expect(chainWays([way(1, 2), way(3, 2), way(3, 4)])).toEqual([coords(1, 2, 3, 4)])
  })

  it('最初の way が逆向きでも、次の way につながる向きにそろえる', () => {
    expect(chainWays([way(2, 1), way(2, 3)])).toEqual([coords(1, 2, 3)])
  })

  it('環状の路線は始点に戻って閉じる', () => {
    const [ring] = chainWays([way(1, 2), way(2, 3), way(3, 1)])
    expect(ring[0]).toEqual(ring[ring.length - 1])
  })

  it('つながらない箇所では、別の折れ線にする', () => {
    expect(chainWays([way(1, 2), way(5, 6), way(6, 7)])).toEqual([coords(1, 2), coords(5, 6, 7)])
  })

  it('way がなければ空', () => {
    expect(chainWays([])).toEqual([])
  })
})

describe('extractTrackWays', () => {
  const elements = [
    {
      type: 'relation',
      id: 10,
      members: [
        { type: 'node', ref: 1, role: 'stop' },
        { type: 'way', ref: 200, role: 'platform' },
        { type: 'way', ref: 101, role: '' },
        { type: 'way', ref: 100, role: '' },
      ],
    },
    { type: 'way', id: 100, ...way(2, 3) },
    { type: 'way', id: 101, ...way(1, 2) },
    { type: 'way', id: 200, ...way(8, 9) },
  ]

  it('線路（role が空）の way だけを、relation の並び順で取り出す', () => {
    expect(extractTrackWays(elements, 10).map((w) => w.nodes)).toEqual([[1, 2], [2, 3]])
  })

  it('relation がなければエラー', () => {
    expect(() => extractTrackWays(elements, 99)).toThrow()
  })
})

describe('roundPosition', () => {
  it('小数 6 桁に丸める', () => {
    expect(roundPosition([139.12345678, 35.98765432])).toEqual([139.123457, 35.987654])
  })
})
